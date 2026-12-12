// Roads for any place, from the map's own vector tiles (B20). Overpass banned or rate-limited us (DECISIONS 21:35),
// but OpenFreeMap serves every road in its `transportation` layer. We fetch the z14 tiles around the venue
// (the map's own loaded tiles only cover the screen), join the pieces the tiles cut, and hand the result to
// lane A's parseOverpass, which cuts at the radius, marks edge nodes and splits roads where they meet.
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import { toLatLng, toLocal } from '../shared/geo'
import type { Layout, LatLng, RoadNetwork, Vec2, Walkway } from '../shared/types'
import { parseOverpass } from '../sim/osm'
import { nearestRoadPoint } from './editor/editorModel'
import { buildingsFromRings, decodeBuildingRings, decodeGroundRings } from './tileBuildings'

export const TILEJSON_URL = 'https://tiles.openfreemap.org/planet'
/** The tiles' most detailed zoom: every road is there, ungeneralised. */
export const TILE_ZOOM = 14
/** How far around the venue roads are loaded. */
export const ROAD_RADIUS_M = 1200

/** End points this close are the same point (pieces cut at a tile edge, quantised tile coordinates). */
const SNAP_M = 2
/** A stretch of road this close to a road already kept is the same road, drawn again in a tile's buffer. */
const COVER_M = 1.5
const STEP_M = 1
const MIN_RUN_M = 3
const NAME_M = 4

/** OpenMapTiles road class -> OSM `highway`, for parseOverpass. Classes not listed (paths, rail, ferries,
 * roads under construction) are not for cars. */
const HIGHWAY: Record<string, string> = {
  motorway: 'motorway',
  trunk: 'trunk',
  primary: 'primary',
  secondary: 'secondary',
  tertiary: 'tertiary',
  minor: 'residential',
  service: 'service',
  track: 'track',
}

/** One road line from one tile, in longitude/latitude. `oneway`: 1 along, -1 against, 0 both ways. */
export interface TileLine {
  cls: string
  oneway: number
  ramp?: boolean
  coords: [number, number][]
}
export interface TileName {
  name: string
  coords: [number, number][]
}

// ---------------------------------------------------------------- tiles

/** The z14 tiles that cover a circle around `origin`. */
export function tilesAround(origin: LatLng, radiusM: number, z = TILE_ZOOM): { x: number; y: number; z: number }[] {
  const sw = toLatLng({ x: -radiusM, y: -radiusM }, origin)
  const ne = toLatLng({ x: radiusM, y: radiusM }, origin)
  const n = 2 ** z
  const tx = (lng: number) => Math.floor(((lng + 180) / 360) * n)
  const ty = (lat: number) => {
    const r = (lat * Math.PI) / 180
    return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)
  }
  const out: { x: number; y: number; z: number }[] = []
  for (let x = tx(sw.lng); x <= tx(ne.lng); x++) for (let y = ty(ne.lat); y <= ty(sw.lat); y++) out.push({ x, y, z })
  return out
}

/** Road lines and road names from one vector tile. */
export function decodeTile(data: ArrayBuffer | Uint8Array, x: number, y: number, z: number): { lines: TileLine[]; names: TileName[] } {
  const tile = new VectorTile(new PbfReader(data instanceof Uint8Array ? data : new Uint8Array(data)))
  const lines: TileLine[] = []
  const names: TileName[] = []
  const each = (layer: string, fn: (coords: [number, number][], props: Record<string, unknown>) => void) => {
    const l = tile.layers[layer]
    if (!l) return
    for (let i = 0; i < l.length; i++) {
      const f = l.feature(i)
      if (f.type !== 2) continue // lines only
      const g = f.toGeoJSON(x, y, z).geometry
      const parts = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []
      for (const c of parts) if (c.length >= 2) fn(c as [number, number][], f.properties)
    }
  }
  each('transportation', (coords, p) =>
    lines.push({ cls: String(p.class ?? ''), oneway: Number(p.oneway ?? 0), ramp: Number(p.ramp ?? 0) === 1, coords }),
  )
  each('transportation_name', (coords, p) => {
    const name = String(p['name:en'] ?? p.name_en ?? p.name ?? '').trim()
    if (name) names.push({ name, coords })
  })
  return { lines, names }
}

/** Roads within `radiusM` of `origin`, from the map's tiles. Throws if the tiles cannot be loaded. */
export async function fetchTileRoads(origin: LatLng, radiusM = ROAD_RADIUS_M, signal?: AbortSignal): Promise<RoadNetwork> {
  return (await fetchTileMap(origin, radiusM, signal)).roads
}

/** What people can walk on, by the tiles' road class (A38), and how wide: about half the carriageway of a road (the rest is cars,
 * parked or moving), all of a path. All widths are assumptions. Motorways, railways and ferries are not for walking. */
const WALK_WIDTH_M: Record<string, number> = { trunk: 6, primary: 6, secondary: 5, tertiary: 4, minor: 4, service: 4, track: 3, path: 3, pedestrian: 5 }

/** How far around the place paths are kept: past the corners of the walk area. */
const WALKWAY_RADIUS_M = 300

/** Roads and paths people walk on near the place, in local metres (A38). */
export function walkwaysFromLines(lines: TileLine[], origin: LatLng, radiusM = WALKWAY_RADIUS_M): Walkway[] {
  return lines
    .filter((l) => WALK_WIDTH_M[l.cls] && !l.ramp)
    .map((l) => ({ points: l.coords.map(([lng, lat]) => toLocal({ lat, lng }, origin)), width: WALK_WIDTH_M[l.cls] }))
    .filter(({ points: p }) => p.slice(1).some((b, i) => project({ x: 0, y: 0 }, p[i], b).d <= radiusM * Math.SQRT2))
}

/** Roads, buildings (B30), and the paths and open ground around (A38), from the same tiles, in one load. */
export interface TileMap {
  roads: RoadNetwork
  buildings: Vec2[][]
  walkways: Walkway[]
  openGround: Vec2[][]
}

export async function fetchTileMap(origin: LatLng, radiusM = ROAD_RADIUS_M, signal?: AbortSignal): Promise<TileMap> {
  const tileJson = (await (await fetch(TILEJSON_URL, { signal })).json()) as { tiles?: string[] }
  const template = tileJson.tiles?.[0]
  if (!template) throw new Error('The map tiles did not say where they are.')
  const all = { lines: [] as TileLine[], names: [] as TileName[], rings: [] as [number, number][][], grounds: [] as [number, number][][] }
  await Promise.all(
    tilesAround(origin, radiusM).map(async ({ x, y, z }) => {
      const res = await fetch(template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)), { signal })
      if (!res.ok) throw new Error(`A map tile answered ${res.status}.`)
      const data = await res.arrayBuffer()
      const t = decodeTile(data, x, y, z)
      all.lines.push(...t.lines)
      all.names.push(...t.names)
      for (const r of decodeBuildingRings(data, x, y, z)) all.rings.push(r)
      for (const r of decodeGroundRings(data, x, y, z)) all.grounds.push(r)
    }),
  )
  return {
    roads: roadsFromLines(all.lines, all.names, origin, radiusM),
    buildings: buildingsFromRings(all.rings, origin),
    walkways: walkwaysFromLines(all.lines, origin),
    openGround: buildingsFromRings(all.grounds, origin, WALKWAY_RADIUS_M),
  }
}

// ---------------------------------------------------------------- joining pieces

type Seg = { a: Vec2; b: Vec2 }

/** Segments in 10 m cells, to find what is near a point quickly. */
class SegIndex {
  private cells = new Map<string, Seg[]>()
  private readonly size = 10
  add(a: Vec2, b: Vec2) {
    const s = { a, b }
    const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)].map((v) => Math.floor(v / this.size))
    const [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)].map((v) => Math.floor(v / this.size))
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = `${x},${y}`
      const list = this.cells.get(k)
      if (list) list.push(s)
      else this.cells.set(k, [s])
    }
  }
  /** Distance from `p` to the nearest segment, looking no further than about one cell. */
  near(p: Vec2): number {
    const cx = Math.floor(p.x / this.size)
    const cy = Math.floor(p.y / this.size)
    let best = Infinity
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) {
      for (const s of this.cells.get(`${x},${y}`) ?? []) best = Math.min(best, project(p, s.a, s.b).d)
    }
    return best
  }
}

function project(p: Vec2, a: Vec2, b: Vec2): { d: number; t: number; q: Vec2 } {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  const q = { x: a.x + dx * t, y: a.y + dy * t }
  return { d: Math.hypot(p.x - q.x, p.y - q.y), t, q }
}

const lengthOf = (pts: Vec2[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0)

type Run = { pts: Vec2[]; highway: string; oneway: number }

/** The stretches of `pts` not already covered by kept roads. Each keeps the line's own corners, so the
 * result is no heavier than the input. */
function uncovered(pts: Vec2[], kept: SegIndex): Vec2[][] {
  const runs: Vec2[][] = []
  let run: Vec2[] | null = null
  let last: Vec2 | null = null
  const visit = (p: Vec2, corner: boolean) => {
    const free = kept.near(p) > COVER_M
    if (free) {
      if (!run) run = last ? [last, p] : [p] // start from the last covered point, which lies on the kept road
      else if (corner) run.push(p)
    } else if (run) {
      run.push(p)
      runs.push(run)
      run = null
    }
    last = p
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / STEP_M))
    for (let s = 0; s < steps; s++) visit(s === 0 ? a : { x: a.x + ((b.x - a.x) * s) / steps, y: a.y + ((b.y - a.y) * s) / steps }, s === 0)
  }
  visit(pts[pts.length - 1], true)
  if (run && (run as Vec2[]).length) runs.push(run)
  // A covered stretch that ended mid-step leaves the run's end where the last sample was: close it there.
  return runs.map((r) => r.filter((p, i) => i === 0 || p !== r[i - 1])).filter((r) => r.length >= 2 && lengthOf(r) >= MIN_RUN_M)
}

/** Road network from tile road lines (any tiles, overlapping or not), in metres from `origin`. */
export function roadsFromLines(lines: TileLine[], names: TileName[], origin: LatLng, radiusM: number): RoadNetwork {
  const reach = radiusM + 100
  const local = lines
    .filter((l) => HIGHWAY[l.cls])
    .map((l) => ({
      highway: HIGHWAY[l.cls] + (l.ramp ? '_link' : ''),
      oneway: l.oneway,
      pts: l.coords.map(([lng, lat]) => toLocal({ lat, lng }, origin)),
    }))
    .filter((l) => l.pts.some((p) => Math.abs(p.x) < reach && Math.abs(p.y) < reach))
    // Longest first: a road drawn whole in one tile wins over the bits of it in its neighbours' buffers.
    .sort((a, b) => lengthOf(b.pts) - lengthOf(a.pts))

  // 1. Drop what another tile already gave us.
  const kept = new SegIndex()
  const runs: Run[] = []
  for (const l of local) {
    const mine = uncovered(l.pts, kept)
    for (const pts of mine) {
      runs.push({ pts, highway: l.highway, oneway: l.oneway })
    }
    for (const pts of mine) for (let i = 0; i < pts.length - 1; i++) kept.add(pts[i], pts[i + 1])
  }

  // 2. One id per place: points within SNAP_M are the same node.
  const reps: Vec2[] = []
  const cells = new Map<string, number[]>()
  const key = (x: number, y: number) => `${x},${y}`
  const nodeAt = (p: Vec2): number => {
    const cx = Math.floor(p.x / SNAP_M)
    const cy = Math.floor(p.y / SNAP_M)
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) {
      for (const i of cells.get(key(x, y)) ?? []) if (Math.hypot(reps[i].x - p.x, reps[i].y - p.y) <= SNAP_M) return i
    }
    reps.push(p)
    const k = key(cx, cy)
    cells.set(k, [...(cells.get(k) ?? []), reps.length - 1])
    return reps.length - 1
  }
  const ids = runs.map((r) => r.pts.map(nodeAt))

  // 3. A run that stops on the side of another road (where a tile's copy was dropped) joins it there.
  const uses = new Map<number, number>()
  for (const list of ids) for (const id of list) uses.set(id, (uses.get(id) ?? 0) + 1)
  ids.forEach((list, ri) => {
    for (const end of [list[0], list[list.length - 1]]) {
      if (uses.get(end)! > 1) continue
      const p = reps[end]
      let best: { ri: number; i: number; d: number } | null = null
      ids.forEach((other, oi) => {
        if (oi === ri) return
        for (let i = 0; i < other.length - 1; i++) {
          const pr = project(p, reps[other[i]], reps[other[i + 1]])
          if (pr.d <= SNAP_M && pr.t > 0 && pr.t < 1 && (!best || pr.d < best.d)) best = { ri: oi, i, d: pr.d }
        }
      })
      if (best) {
        const b = best as { ri: number; i: number }
        ids[b.ri].splice(b.i + 1, 0, end)
        uses.set(end, 2)
      }
    }
  })

  // 4. Pieces that only meet each other, end to end, with the same road type, become one road again.
  mergeChains(ids, runs)

  // 5. Names: the nearest named line to a run's middle.
  const named = names.map((n) => ({ name: n.name, pts: n.coords.map(([lng, lat]) => toLocal({ lat, lng }, origin)) }))
  const nameOf = (list: number[]): string | undefined => {
    const pts = list.map((i) => reps[i])
    const mid = pts[Math.floor(pts.length / 2)]
    const m = pts.length === 2 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : mid
    let best: { name: string; d: number } | null = null
    for (const n of named) {
      for (let i = 0; i < n.pts.length - 1; i++) {
        const d = project(m, n.pts[i], n.pts[i + 1]).d
        if (d <= NAME_M && (!best || d < best.d)) best = { name: n.name, d }
      }
    }
    return best?.name
  }

  // 6. Overpass shape, for parseOverpass.
  const elements: unknown[] = reps.map((p, i) => {
    const ll = toLatLng(p, origin)
    return { type: 'node', id: i + 1, lat: ll.lat, lon: ll.lng }
  })
  ids.forEach((list, ri) => {
    if (!list.length) return
    const nodes = list.filter((id, i) => i === 0 || id !== list[i - 1]).map((id) => id + 1)
    if (nodes.length < 2) return
    const r = runs[ri]
    const name = nameOf(list)
    const tags: Record<string, string> = { highway: r.highway }
    if (r.oneway === 1) tags.oneway = 'yes'
    else if (r.oneway === -1) tags.oneway = '-1'
    else tags.oneway = 'no'
    if (name) tags.name = name
    elements.push({ type: 'way', id: ri + 1, nodes, tags })
  })
  return parseOverpass({ elements }, origin, radiusM)
}

/** Joins runs that meet end to end at a point no other run touches, when they are the same kind of road and
 * one way runs on in the same direction. Joined runs are emptied, not removed, so indexes stay valid. */
function mergeChains(ids: number[][], runs: Run[]): void {
  const same = (a: Run, b: Run) => a.highway === b.highway && a.oneway === b.oneway
  for (let changed = true; changed; ) {
    changed = false
    const touches = new Map<number, number>()
    for (const list of ids) for (const id of list) touches.set(id, (touches.get(id) ?? 0) + 1)
    const ends = new Map<number, { ri: number; atStart: boolean }[]>()
    ids.forEach((list, ri) => {
      if (list.length < 2 || list[0] === list[list.length - 1]) return // empty, or a loop
      for (const atStart of [true, false]) {
        const id = atStart ? list[0] : list[list.length - 1]
        ends.set(id, [...(ends.get(id) ?? []), { ri, atStart }])
      }
    })
    for (const [id, here] of ends) {
      if (here.length !== 2 || touches.get(id) !== 2 || here[0].ri === here[1].ri) continue
      let [x, y] = here
      if (!same(runs[x.ri], runs[y.ri])) continue
      // Make x end here and y start here; a one-way road may not be turned round.
      if (x.atStart && !y.atStart) [x, y] = [y, x]
      const xl = ids[x.ri]
      const yl = ids[y.ri]
      const turnX = x.atStart
      const turnY = !y.atStart
      if ((turnX || turnY) && runs[x.ri].oneway !== 0) continue
      const a = turnX ? [...xl].reverse() : xl
      const b = turnY ? [...yl].reverse() : yl
      ids[x.ri] = [...a, ...b.slice(1)]
      ids[y.ri] = []
      changed = true
      break
    }
  }
}

/** The layout moved onto new roads: drop-offs snapped onto the nearest road (as exampleWithRoads does). */
export function withRoads(layout: Layout, roads: RoadNetwork): Layout {
  const elements = layout.elements.map((e) => {
    if (e.kind !== 'dropoff' || !e.points.length) return e
    const snap = nearestRoadPoint(e.points[0], roads)
    return snap ? { ...e, points: [snap.p], roadId: snap.roadId } : e
  })
  return { ...layout, roads, elements }
}
