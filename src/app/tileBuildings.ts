// Buildings from the map's own tiles block walking (B30). Jaiv's own place (Satish Dhawan hostel, IIT BHU): people
// walked straight through hostels and canteens, because only walls and stalls the user drew were obstacles. The
// same z14 OpenFreeMap tiles that give the roads (B20) carry a `building` layer; its outer rings become stalls for
// the simulation only (ids `mask-building-N`, not drawn or picked in the editor), merged at run time.
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import { toLocal } from '../shared/geo'
import type { Box, LatLng, Layout, LayoutElement, Vec2 } from '../shared/types'

export const BUILDING_PREFIX = 'mask-building-'
export const BUILDING_LABEL = 'Building (from the map)'
/** Smaller than this is a kiosk or a tile's sliver of a building, not worth blocking. */
const MIN_AREA_M2 = 4
/** A gate, arrival point or drop-off this close to a building keeps that building open. */
const KEEP_CLEAR_M = 2

/** Outer rings of the `building` polygons in one vector tile, in longitude/latitude. */
export function decodeBuildingRings(data: ArrayBuffer | Uint8Array, x: number, y: number, z: number): [number, number][][] {
  const tile = new VectorTile(new PbfReader(data instanceof Uint8Array ? data : new Uint8Array(data)))
  const layer = tile.layers.building
  const rings: [number, number][][] = []
  if (!layer) return rings
  for (let i = 0; i < layer.length; i++) {
    const f = layer.feature(i)
    if (f.type !== 3) continue // polygons only
    const g = f.toGeoJSON(x, y, z).geometry
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []
    for (const p of polys) if (p[0]?.length >= 4) rings.push(p[0] as [number, number][])
  }
  return rings
}

const area = (pts: Vec2[]) => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p.x * q.y - q.x * p.y }, 0)) / 2

const boxOf = (pts: Vec2[]): Box => ({
  min: { x: Math.min(...pts.map((p) => p.x)), y: Math.min(...pts.map((p) => p.y)) },
  max: { x: Math.max(...pts.map((p) => p.x)), y: Math.max(...pts.map((p) => p.y)) },
})
const boxesMeet = (a: Box, b: Box, pad = 0) =>
  a.min.x - pad <= b.max.x && b.min.x - pad <= a.max.x && a.min.y - pad <= b.max.y && b.min.y - pad <= a.max.y

/** How far around the place buildings are kept: more than any walk area (about 300 x 300 m), so moving the walk
 * area a little needs no new load. */
export const BUILDING_RADIUS_M = 500

/** Building outlines in local metres near the place, closing point dropped, slivers and repeats skipped. */
export function buildingsFromRings(rings: [number, number][][], origin: LatLng, radiusM = BUILDING_RADIUS_M): Vec2[][] {
  const near: Box = { min: { x: -radiusM, y: -radiusM }, max: { x: radiusM, y: radiusM } }
  const out: Vec2[][] = []
  const seen = new Set<string>()
  for (const ring of rings) {
    const pts = ring.map(([lng, lat]) => toLocal({ lat, lng }, origin))
    const last = pts[pts.length - 1]
    if (pts.length > 1 && Math.hypot(last.x - pts[0].x, last.y - pts[0].y) < 0.01) pts.pop()
    if (pts.length < 3 || area(pts) < MIN_AREA_M2 || !boxesMeet(boxOf(pts), near)) continue
    // The same building comes in every tile whose buffer it reaches.
    const key = pts.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(';')
    if (seen.has(key)) continue
    seen.add(key)
    out.push(pts)
  }
  return out
}

function inside(p: Vec2, poly: Vec2[]): boolean {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

function segsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const o = (p: Vec2, q: Vec2, r: Vec2) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0
}

const edges = (pts: Vec2[], closed: boolean) =>
  pts.slice(0, closed ? pts.length : pts.length - 1).map((p, i) => [p, pts[(i + 1) % pts.length]] as const)

/** How far a point or line is from a building outline (0 when it is inside or crosses it). */
function distance(shape: Vec2[], closed: boolean, building: Vec2[]): number {
  if (shape.some((p) => inside(p, building))) return 0
  if (closed && building.some((p) => inside(p, shape))) return 0
  const bEdges = edges(building, true)
  if (shape.length === 1) return Math.min(...bEdges.map(([a, b]) => segDist(shape[0], a, b)))
  const sEdges = edges(shape, closed)
  if (sEdges.some(([a, b]) => bEdges.some(([c, d]) => segsCross(a, b, c, d)))) return 0
  let best = Infinity
  for (const [a, b] of sEdges) for (const p of building) best = Math.min(best, segDist(p, a, b))
  for (const [a, b] of bEdges) for (const p of shape) best = Math.min(best, segDist(p, a, b))
  return best
}

/** What the user marked must stay reachable: a building is left out when it overlaps a target or parking, or a
 * gate, arrival point or drop-off is within 2 m of it. */
function keepsOpen(building: Vec2[], marked: LayoutElement[]): boolean {
  const box = boxOf(building)
  return marked.some((e) => {
    if (!boxesMeet(boxOf(e.points), box, KEEP_CLEAR_M)) return false
    const area = e.kind === 'target' || e.kind === 'parking'
    return distance(e.points, area, building) <= (area ? 0 : KEEP_CLEAR_M)
  })
}

/** True for the stalls `withBuildings` adds. */
export const isMapBuilding = (e: LayoutElement) => e.id.startsWith(BUILDING_PREFIX)

/** The user's own layout again: the map's buildings taken out (a fix found on the simulation layout carries them). */
export const withoutBuildings = (layout: Layout): Layout =>
  layout.elements.some(isMapBuilding) ? { ...layout, elements: layout.elements.filter((e) => !isMapBuilding(e)) } : layout

/** The layout the simulation runs on: the user's layout plus the map's buildings as stalls. The editor keeps the
 * user's own layout; this is merged at run time only. */
export function withBuildings(layout: Layout, buildings: Vec2[][]): Layout {
  if (!buildings.length) return layout
  const marked = layout.elements.filter(
    (e) => e.points.length && (e.kind === 'target' || e.kind === 'parking' || e.kind === 'gate' || e.kind === 'spawn' || e.kind === 'dropoff'),
  )
  const added: LayoutElement[] = []
  for (const b of buildings) {
    if (!boxesMeet(boxOf(b), layout.walkArea) || keepsOpen(b, marked)) continue
    added.push({ id: `${BUILDING_PREFIX}${added.length + 1}`, kind: 'stall', points: b, label: BUILDING_LABEL })
  }
  return added.length ? { ...layout, elements: [...layout.elements, ...added] } : layout
}

/** How many of these buildings the simulation will treat as solid. */
export function blockedCount(layout: Layout, buildings: Vec2[][]): number {
  return withBuildings(layout, buildings).elements.filter(isMapBuilding).length
}
