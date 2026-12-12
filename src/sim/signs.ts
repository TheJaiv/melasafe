import type { Layout, LayoutElement, PlanSign, RoadNetwork, RoadSegment, SignArrow, SignKind, SimResult, Vec2 } from '../shared/types'
import { crowdFields, GOAL_EXIT, GOAL_TARGET } from './crowd'
import { canStep } from './field'
import { buildGrid, cellAt, cellCentre, type Grid } from './grid'
import { sharesDiffer, spawnShares } from './shares'

// Where the organiser puts banners, and which way each arrow points. Drivers get
// one at every junction on the way to a parking lot or drop-off; people on foot
// get one wherever their way turns and at each gate they pass.

const LOOK_M = 10 // how far each side of a point the heading is measured
const STRAIGHT_DEG = 30 // a turn smaller than this is "straight"
const WALK_TURN_DEG = 35 // a walking route turning more than this within LOOK_M gets a banner
const MERGE_M = 15
const MAX_DRIVE = 6
const MAX_WALK = 8
const MIN_JUNCTION = 3 // segments meeting at a node for it to count as a junction

interface Banner {
  p: Vec2
  heading: number
  arrow: SignArrow
  audience: PlanSign['audience']
  kind: SignKind
  label: string
  /** How busy the routes through it are; decides which banners survive the cap. */
  weight: number
}

/** How many banners an event of `people` is worth (A28): a small party does not need what a mela does.
 * These are our own sizes, not a standard. With no `people` the most there can be. */
function bannerCaps(people?: number): { drive: number; walk: number } {
  if (people === undefined) return { drive: MAX_DRIVE, walk: MAX_WALK }
  const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
  return { drive: clamp(1 + Math.round(people / 250), 2, MAX_DRIVE), walk: clamp(1 + Math.round(people / 200), 3, MAX_WALK) }
}

/** Banners for one run, drive banners first (S1, S2, ...), each in route order. `opts.people` (everyone the
 * event brings) sizes how many there are. */
export function planSigns(layout: Layout, result: SimResult, opts: { people?: number } = {}): PlanSign[] {
  const caps = bannerCaps(opts.people)
  const banners = [...limit(shareLots(driveBanners(layout, result)), caps.drive), ...limit(walkBanners(layout, result), caps.walk)]
  return banners.map((b, i) => ({
    id: `S${i + 1}`,
    p: b.p,
    headingDeg: Math.round(b.heading) % 360,
    arrow: b.arrow,
    audience: b.audience,
    kind: b.kind,
    label: b.label,
  }))
}

/** One banner where drivers to several lots turn the same way at the same junction: "Parking A and B", or just
 * "Parking" for three or more or for lots with their own names. */
function shareLots(banners: Banner[]): Banner[] {
  const groups: { first: Banner; labels: string[]; weight: number }[] = []
  for (const b of banners) {
    const group = groups.find((g) => g.first.audience === b.audience && g.first.kind === b.kind && g.first.arrow === b.arrow && dist(g.first.p, b.p) <= 3)
    if (!group) groups.push({ first: b, labels: [b.label], weight: b.weight })
    else {
      if (!group.labels.includes(b.label)) group.labels.push(b.label)
      group.weight += b.weight
    }
  }
  return groups.map(({ first, labels, weight }) => {
    const letters = labels.map((l) => /^Parking ([A-Z])$/.exec(l)?.[1])
    const label =
      labels.length === 1
        ? first.label
        : first.kind !== 'parking'
          ? first.label
          : labels.length === 2 && letters.every(Boolean)
            ? `Parking ${(letters as string[]).sort().join(' and ')}`
            : 'Parking'
    return { ...first, label, weight }
  })
}

/** The way a visitor walks from `from` to the target, one point per cell, by
 * stepping down the walking-distance field. `from` may lie outside the walk
 * area (a lot or drop-off); the route then starts at the nearest walkable cell.
 * Empty when the target cannot be reached. Treats `layout` as unchanged between calls. */
export function walkRoute(layout: Layout, from: Vec2): Vec2[] {
  const { grid, target } = routingOf(layout)
  return descend(grid, target, from)
}

// ---------------------------------------------------------------- shared geometry

export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y)

export function lengthOf(pts: Vec2[]): number {
  let n = 0
  for (let i = 1; i < pts.length; i++) n += dist(pts[i - 1], pts[i])
  return n
}

/** The point `s` metres along a polyline, clamped to its ends. */
export function pointAt(pts: Vec2[], s: number): Vec2 {
  if (s <= 0) return pts[0]
  let left = s
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i])
    if (left <= d && d > 0) {
      const t = left / d
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t }
    }
    left -= d
  }
  return pts[pts.length - 1]
}

/** Direction from a to b in degrees, 0 = north (y up), 90 = east. */
function compass(a: Vec2, b: Vec2): number {
  return ((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI + 360) % 360
}

/** Signed turn from heading `from` to `to`, in (-180, 180]. Positive is clockwise: right. */
function turnOf(from: number, to: number): number {
  let t = (((to - from) % 360) + 360) % 360
  if (t > 180) t -= 360
  return t
}

const arrowFor = (turn: number): SignArrow => (Math.abs(turn) < STRAIGHT_DEG ? 'straight' : turn > 0 ? 'right' : 'left')

/** Heading over the last LOOK_M metres of a polyline. */
const headingIn = (pts: Vec2[]) => compass(pointAt(pts, lengthOf(pts) - LOOK_M), pts[pts.length - 1])
/** Heading over the first LOOK_M metres of a polyline. */
const headingOut = (pts: Vec2[]) => compass(pts[0], pointAt(pts, LOOK_M))

/** Keeps the `max` heaviest, in their original order. */
function limit<T extends { weight: number }>(list: T[], max: number): T[] {
  if (list.length <= max) return list
  const keep = new Set(
    list
      .map((_, i) => i)
      .sort((a, b) => list[b].weight - list[a].weight || a - b)
      .slice(0, max),
  )
  return list.filter((_, i) => keep.has(i))
}

/** Adds `b`, or its weight to a banner already near it that says the same thing. */
function addMerged(list: Banner[], b: Banner): void {
  const same = list.find(
    (o) => o.audience === b.audience && o.kind === b.kind && o.label === b.label && o.arrow === b.arrow && dist(o.p, b.p) <= MERGE_M,
  )
  if (same) same.weight += b.weight
  else list.push({ ...b })
}

export const centroid = (pts: Vec2[]): Vec2 => ({ x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length })

export function parkingLabel(layout: Layout, e: LayoutElement): string {
  if (e.label) return e.label
  const n = layout.elements.filter((x) => x.kind === 'parking').findIndex((x) => x.id === e.id)
  return `Parking ${n < 26 ? String.fromCharCode(65 + n) : n + 1}`
}

/** The lots that got vehicles (all of them when the run has no lot report). */
export function usedLots(layout: Layout, result: SimResult): { e: LayoutElement; cars: number }[] {
  const lots = layout.elements.filter((e) => e.kind === 'parking' && e.points.length > 0)
  if (!result.lots) return lots.map((e) => ({ e, cars: 1 }))
  return lots.flatMap((e) => {
    const cars = result.lots!.find((l) => l.lotId === e.id)?.carsParked ?? 0
    return cars > 0 ? [{ e, cars }] : []
  })
}

// ---------------------------------------------------------------- drive banners

interface Arc {
  to: number
  /** Points in the direction of travel. */
  pts: Vec2[]
  len: number
}

interface RoadGraph {
  nodes: RoadNetwork['nodes']
  arcs: Arc[][]
  degree: number[]
}

function roadGraph(roads: RoadNetwork): RoadGraph {
  const index = new Map(roads.nodes.map((n, i) => [n.id, i]))
  const arcs: Arc[][] = roads.nodes.map(() => [])
  const degree = roads.nodes.map(() => 0)
  for (const s of roads.segments) {
    const a = index.get(s.from)
    const b = index.get(s.to)
    if (a === undefined || b === undefined) continue
    const len = lengthOf(s.points)
    degree[a]++
    degree[b]++
    arcs[a].push({ to: b, pts: s.points, len })
    if (!s.oneway) arcs[b].push({ to: a, pts: s.points.toReversed(), len })
  }
  return { nodes: roads.nodes, arcs, degree }
}

/** Shortest road distance from `source` to every node, and the arc taken to reach it. */
function shortestFrom(graph: RoadGraph, source: number): { dist: Float64Array; via: (Arc | null)[]; back: Int32Array } {
  const n = graph.nodes.length
  const d = new Float64Array(n).fill(Infinity)
  const via: (Arc | null)[] = new Array(n).fill(null)
  const back = new Int32Array(n).fill(-1)
  const done = new Uint8Array(n)
  d[source] = 0
  for (;;) {
    let u = -1
    for (let i = 0; i < n; i++) if (!done[i] && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i
    if (u < 0) break
    done[u] = 1
    for (const arc of graph.arcs[u]) {
      if (d[u] + arc.len < d[arc.to]) {
        d[arc.to] = d[u] + arc.len
        via[arc.to] = arc
        back[arc.to] = u
      }
    }
  }
  return { dist: d, via, back }
}

interface Destination {
  label: string
  kind: 'parking' | 'drop-off'
  weight: number
  /** The segment it sits on, and how far along it (from its `from` node). */
  segment: RoadSegment
  at: number
}

/** The road a stop is on: its own for a drop-off with a `roadId`, else the nearest. */
export function locate(roads: RoadNetwork, p: Vec2, roadId?: string): { segment: RoadSegment; at: number } | null {
  let best: { segment: RoadSegment; at: number; d: number } | null = null
  for (const segment of roads.segments) {
    if (roadId !== undefined && segment.id !== roadId) continue
    let along = 0
    for (let i = 1; i < segment.points.length; i++) {
      const a = segment.points[i - 1]
      const b = segment.points[i]
      const len = dist(a, b)
      const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (len * len)))
      const d = dist(p, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
      if (!best || d < best.d) best = { segment, at: along + t * len, d }
      along += len
    }
  }
  return best && { segment: best.segment, at: best.at }
}

function driveBanners(layout: Layout, result: SimResult): Banner[] {
  const { roads } = layout
  const graph = roadGraph(roads)
  const nodeIndex = new Map(roads.nodes.map((n, i) => [n.id, i]))
  const entries = roads.nodes.flatMap((n, i) => (n.edge ? [i] : []))
  if (entries.length === 0) return []

  const destinations: Destination[] = []
  for (const { e, cars } of usedLots(layout, result)) {
    const at = locate(roads, centroid(e.points))
    if (at) destinations.push({ label: parkingLabel(layout, e), kind: 'parking', weight: cars, ...at })
  }
  for (const e of layout.elements.filter((x) => x.kind === 'dropoff' && x.points.length > 0)) {
    const at = locate(roads, e.points[0], e.roadId) ?? locate(roads, e.points[0])
    if (at) destinations.push({ label: e.label ?? 'Drop-off', kind: 'drop-off', weight: 1, ...at })
  }
  destinations.sort((a, b) => b.weight - a.weight)

  const reach = entries.map((source) => shortestFrom(graph, source))
  const out: Banner[] = []
  for (const dest of destinations) {
    const seg = dest.segment
    const total = lengthOf(seg.points)
    // A car turns into the stop's road from its `from` node, or from either end if two-way.
    const ends = [
      { node: nodeIndex.get(seg.from)!, cost: dest.at, pts: seg.points },
      ...(seg.oneway ? [] : [{ node: nodeIndex.get(seg.to)!, cost: total - dest.at, pts: seg.points.toReversed() }]),
    ].filter((x) => x.node !== undefined)
    entries.forEach((source, k) => {
      const r = reach[k]
      let best: { end: (typeof ends)[number]; cost: number } | null = null
      for (const end of ends) {
        const cost = r.dist[end.node] + end.cost
        if (cost < Infinity && (!best || cost < best.cost)) best = { end, cost }
      }
      if (!best) return
      // Walk back from the end node to the entry to get the arcs in order.
      const arcs: Arc[] = []
      const nodes = [best.end.node]
      for (let n = best.end.node; n !== source; n = r.back[n]) {
        arcs.unshift(r.via[n]!)
        nodes.unshift(r.back[n])
      }
      for (let i = 0; i < nodes.length; i++) {
        if (graph.degree[nodes[i]] < MIN_JUNCTION) continue
        const outPts = i < arcs.length ? arcs[i].pts : best.end.pts
        const outHeading = headingOut(outPts)
        const turn = i > 0 ? turnOf(headingIn(arcs[i - 1].pts), outHeading) : 0
        addMerged(out, {
          p: { ...graph.nodes[nodes[i]].p },
          heading: outHeading,
          arrow: arrowFor(turn),
          audience: 'drive',
          kind: dest.kind,
          label: dest.label,
          weight: dest.weight,
        })
      }
    })
  }
  return out
}

// ---------------------------------------------------------------- walk banners

interface Routing {
  grid: Grid
  target: Float32Array
  exit: Float32Array
}

const routes = new WeakMap<Layout, Routing>()

function routingOf(layout: Layout): Routing {
  let r = routes.get(layout)
  if (!r) {
    const grid = buildGrid(layout, 1)
    const fields = crowdFields(grid)
    r = { grid, target: fields[GOAL_TARGET], exit: fields[GOAL_EXIT] }
    routes.set(layout, r)
  }
  return r
}

/** The cell nearest `p` that has a finite distance, or -1. */
function startCell(grid: Grid, field: Float32Array, p: Vec2): number {
  const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v)))
  const col = clamp((p.x - grid.origin.x) / grid.cell, grid.w)
  const row = clamp((p.y - grid.origin.y) / grid.cell, grid.h)
  if (Number.isFinite(field[row * grid.w + col])) return row * grid.w + col
  for (let r = 1; r < Math.max(grid.w, grid.h); r++) {
    let best = -1
    let bestD = Infinity
    for (let dr = -r; dr <= r; dr++) {
      for (let dc = -r; dc <= r; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== r) continue
        const c = col + dc
        const rw = row + dr
        if (c < 0 || rw < 0 || c >= grid.w || rw >= grid.h || !Number.isFinite(field[rw * grid.w + c])) continue
        const d = dr * dr + dc * dc
        if (d < bestD) {
          bestD = d
          best = rw * grid.w + c
        }
      }
    }
    if (best >= 0) return best
  }
  return -1
}

/** Steps to the neighbour with the smallest distance until a goal cell is reached. */
function descend(grid: Grid, field: Float32Array, from: Vec2): Vec2[] {
  let cur = startCell(grid, field, from)
  if (cur < 0) return []
  const route = [cellCentre(grid, cur)]
  for (let n = grid.w * grid.h; n > 0 && field[cur] > 0; n--) {
    const col = cur % grid.w
    const row = (cur - col) / grid.w
    let best = -1
    let bestV = field[cur]
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dr === 0 && dc === 0) || !canStep(grid, col, row, dc, dr)) continue
        const i = cur + dr * grid.w + dc
        if (field[i] < bestV) {
          bestV = field[i]
          best = i
        }
      }
    }
    if (best < 0) break
    cur = best
    route.push(cellCentre(grid, cur))
  }
  return route
}

/** The route as points 1 m apart. */
function resample(route: Vec2[]): Vec2[] {
  if (route.length < 2) return route
  const total = lengthOf(route)
  return Array.from({ length: Math.floor(total) + 1 }, (_, i) => pointAt(route, i))
}

interface Along {
  p: Vec2
  heading: number
  arrow: SignArrow
}

/** Where along a route a banner is needed: at each turn of more than WALK_TURN_DEG
 * within LOOK_M metres, and where it first crosses each of `gates`' cells. */
function bannersAlong(grid: Grid, route: Vec2[], gates: string[]): Along[] {
  const pts = resample(route)
  const found: { i: number; turn: number }[] = []
  const headingAt = (i: number) => {
    const lo = Math.max(0, i - LOOK_M)
    const hi = Math.min(pts.length - 1, i + LOOK_M)
    return { inH: i > lo ? compass(pts[lo], pts[i]) : null, outH: hi > i ? compass(pts[i], pts[hi]) : null, lo, hi }
  }

  // Turns: take the sharpest point of each run of points that turn enough.
  let run: { i: number; turn: number } | null = null
  for (let i = 0; i < pts.length; i++) {
    const { inH, outH, lo, hi } = headingAt(i)
    const turn = inH !== null && outH !== null && i - lo >= LOOK_M / 2 && hi - i >= LOOK_M / 2 ? turnOf(inH, outH) : 0
    if (Math.abs(turn) > WALK_TURN_DEG) {
      if (!run || Math.abs(turn) > Math.abs(run.turn)) run = { i, turn }
    } else if (run) {
      found.push(run)
      run = null
    }
  }
  if (run) found.push(run)

  // Gates: the first point of the route inside each gate.
  const seen = new Set<string>()
  pts.forEach((p, i) => {
    const c = cellAt(grid, p)
    for (const id of gates) {
      if (!seen.has(id) && grid.gateCells[id]?.includes(c)) {
        seen.add(id)
        const { inH, outH } = headingAt(i)
        found.push({ i, turn: inH !== null && outH !== null ? turnOf(inH, outH) : 0 })
      }
    }
  })

  return found
    .sort((a, b) => a.i - b.i)
    .map(({ i, turn }) => ({ p: { ...pts[i] }, heading: headingAt(i).outH ?? headingAt(i).inH ?? 0, arrow: arrowFor(turn) }))
}

function walkBanners(layout: Layout, result: SimResult): Banner[] {
  const { grid, target, exit } = routingOf(layout)
  const elements = (kind: LayoutElement['kind']) => layout.elements.filter((e) => e.kind === kind && e.points.length > 0)
  const targets = elements('target')
  const eventLabel = targets.find((t) => t.label)?.label ?? 'Event'
  const lots = usedLots(layout, result)
  const everyCar = Math.max(1, lots.reduce((sum, l) => sum + l.cars, 0))
  const gatesWhere = (allowed: (role: string) => boolean) => elements('gate').filter((g) => allowed(g.role ?? 'both')).map((g) => g.id)

  // Visitors come from each lot, drop-off and spawn. With no scenario here, a
  // spawn counts as busy as all the lots together.
  const sources = [
    ...lots.map(({ e, cars }) => ({ from: centroid(e.points), weight: cars })),
    ...elements('dropoff').map((e) => ({ from: e.points[0], weight: 1 })),
    // With shares (A35) the busier points weigh more; equal shares weigh 1 each, as before.
    ...elements('spawn').map((e, _, all) => ({ from: e.points[0], weight: everyCar * (sharesDiffer(layout) ? (spawnShares(layout).get(e.id) ?? 0) * all.length : 1) })),
  ]
  const out: Banner[] = []
  const add = (list: Along[], kind: SignKind, label: string, weight: number) => {
    for (const a of list) addMerged(out, { ...a, audience: 'walk', kind, label, weight })
  }
  for (const s of sources) {
    const route = descend(grid, target, s.from)
    if (route.length > 1) add(bannersAlong(grid, route, gatesWhere((role) => role !== 'exit')), 'event', eventLabel, s.weight)
  }

  // From the target out to an exit gate, when the layout has one.
  if (elements('gate').some((g) => g.role === 'exit') && targets.length > 0) {
    const route = descend(grid, exit, centroid(targets[0].points))
    if (route.length > 1) add(bannersAlong(grid, route, gatesWhere((role) => role !== 'entry')), 'exit', 'Exit', everyCar)
  }
  return out
}

// ---------------------------------------------------------------- helpers for barricades and posts (A17)

/** Where people walk from: each lot that got cars, each drop-off and each spawn. */
export function walkOrigins(layout: Layout, result: SimResult): Vec2[] {
  const other = layout.elements.filter((e) => (e.kind === 'dropoff' || e.kind === 'spawn') && e.points.length > 0).map((e) => e.points[0])
  return [...usedLots(layout, result).map((l) => centroid(l.e.points)), ...other]
}

/** Route from `from` to the exit gates, or to the nearest way out. */
export function exitRoute(layout: Layout, from: Vec2): Vec2[] {
  const { grid, exit } = routingOf(layout)
  return descend(grid, exit, from)
}

/** Ids of the gates a route passes through, in order. */
export function gatesAlong(layout: Layout, route: Vec2[]): string[] {
  const { grid } = routingOf(layout)
  const seen: string[] = []
  for (const p of resample(route)) {
    const c = cellAt(grid, p)
    for (const [id, cells] of Object.entries(grid.gateCells)) if (!seen.includes(id) && cells.includes(c)) seen.push(id)
  }
  return seen
}
