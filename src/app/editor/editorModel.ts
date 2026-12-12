// Pure editor logic (no React, no MapLibre) so it runs in Node tests.
import { toLatLng } from '../../shared/geo'
import { shortLabel } from '../legend'
import type { ElementKind, GateRole, Layout, LayoutElement, RoadNetwork, Vec2, RoadNode, RoadSegment } from '../../shared/types'

export const KIND_INFO: Record<ElementKind, { label: string; shape: 'line' | 'polygon' | 'point'; hint: string }> = {
  gate: { label: 'Gate', shape: 'line', hint: 'Tap both sides of the opening.' },
  wall: { label: 'Wall', shape: 'line', hint: 'Tap along the wall, then Done.' },
  barrier: { label: 'Barrier', shape: 'line', hint: 'Tap along the barrier, then Done.' },
  stall: { label: 'Stall or stage', shape: 'polygon', hint: 'Tap the corners, then Done.' },
  parking: { label: 'Parking', shape: 'polygon', hint: 'Tap the corners, then Done.' },
  dropoff: { label: 'Drop-off', shape: 'point', hint: 'Tap a road where cars stop.' },
  spawn: { label: 'Where people come from', shape: 'point', hint: 'Tap a bus stand or lane mouth.' },
  target: { label: 'Where people go', shape: 'polygon', hint: 'Tap the corners of the darshan area, then Done.' },
}

export const KINDS = Object.keys(KIND_INFO) as ElementKind[]

/** Drawing tools: every element kind, plus roads inside the venue (B15). */
export type Tool = ElementKind | 'road'
export const TOOL_INFO: Record<Tool, { label: string; shape: 'line' | 'polygon' | 'point'; hint: string }> = {
  ...KIND_INFO,
  road: {
    label: 'Road inside',
    shape: 'line',
    hint: 'Tap along a road the map is missing, then Done. Its ends join the roads they touch.',
  },
}
export const isDrawnRoad = (id: string) => id.startsWith('drawn-road-')

/** How each gate use is drawn on the map (colour, plus a dashed line for exits so it does not rely on colour alone) and explained in the legend. */
export const GATE_STYLE: Record<GateRole, { label: string; meaning: string; color: string; dashed: boolean }> = {
  entry: { label: 'Entry gate', meaning: 'People walk in here only.', color: '#6b4c9a', dashed: false },
  exit: { label: 'Exit gate', meaning: 'People walk out here only.', color: '#9a5b13', dashed: true },
  both: { label: 'In and out gate', meaning: 'Used both ways.', color: '#2f6690', dashed: false },
}

const MIN_POINTS = { line: 2, polygon: 3, point: 1 }

/** True once the draft has as many points as this kind can take (gates and points finish by themselves). */
export function draftIsFull(kind: Tool, count: number): boolean {
  return (kind === 'gate' && count >= 2) || (TOOL_INFO[kind].shape === 'point' && count >= 1)
}

export function canFinish(kind: Tool, count: number): boolean {
  return count >= MIN_POINTS[TOOL_INFO[kind].shape]
}

function uniqueId(kind: ElementKind, existing: { id: string }[]): string {
  const ids = new Set(existing.map((e) => e.id))
  let n = 1
  while (ids.has(`${kind}-${n}`)) n++
  return `${kind}-${n}`
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y)

/** Turn the tapped points into an element, or null if there are too few. */
export function finishShape(kind: ElementKind, points: Vec2[], existing: { id: string }[], roads: RoadNetwork): LayoutElement | null {
  if (!canFinish(kind, points.length)) return null
  const id = uniqueId(kind, existing)
  if (kind === 'gate') {
    const two = points.slice(0, 2)
    return { id, kind, points: two, role: 'both', width: Math.round(dist(two[0], two[1]) * 10) / 10 }
  }
  if (kind === 'dropoff') {
    const snap = nearestRoadPoint(points[0], roads)
    return snap ? { id, kind, points: [snap.p], roadId: snap.roadId } : { id, kind, points: [points[0]] }
  }
  if (KIND_INFO[kind].shape === 'point') return { id, kind, points: [points[0]] }
  if (kind === 'parking') return { id, kind, points: [...points], capacity: 100 }
  return { id, kind, points: [...points] }
}

function closestOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return { x: a.x + t * dx, y: a.y + t * dy }
}

/** Closest point on any road, with that road's id. Null when there are no roads. */
export function nearestRoadPoint(p: Vec2, roads: RoadNetwork): { roadId: string; p: Vec2 } | null {
  let best: { roadId: string; p: Vec2; d: number } | null = null
  for (const seg of roads.segments) {
    for (let i = 0; i + 1 < seg.points.length; i++) {
      const q = closestOnSegment(p, seg.points[i], seg.points[i + 1])
      const d = dist(p, q)
      if (!best || d < best.d) best = { roadId: seg.id, p: q, d }
    }
  }
  return best && { roadId: best.roadId, p: best.p }
}

function insidePolygon(p: Vec2, poly: Vec2[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

function distanceTo(p: Vec2, el: LayoutElement): number {
  const shape = KIND_INFO[el.kind].shape
  if (shape === 'point') return el.points.length ? dist(p, el.points[0]) : Infinity
  if (shape === 'polygon' && insidePolygon(p, el.points)) return 0
  const ring = shape === 'polygon' ? [...el.points, el.points[0]] : el.points
  let d = Infinity
  for (let i = 0; i + 1 < ring.length; i++) d = Math.min(d, dist(p, closestOnSegment(p, ring[i], ring[i + 1])))
  return d
}

/** Id of the element under the tap (points and lines win over the polygon they sit in). */
export function hitTest(p: Vec2, elements: LayoutElement[], toleranceM: number): string | null {
  let best: { id: string; d: number; rank: number } | null = null
  for (const el of elements) {
    if (el.id.startsWith(MASK_PREFIX)) continue // not drawn, so not picked
    const d = distanceTo(p, el)
    if (d > toleranceM) continue
    const rank = KIND_INFO[el.kind].shape === 'polygon' && d === 0 ? 1 : 0
    if (!best || rank < best.rank || (rank === best.rank && d < best.d)) best = { id: el.id, d, rank }
  }
  return best?.id ?? null
}

export function moveElement(el: LayoutElement, dx: number, dy: number): LayoutElement {
  return { ...el, points: el.points.map((q) => ({ x: q.x + dx, y: q.y + dy })) }
}

// ---------------------------------------------------------------- saving

export const STORAGE_KEY = 'melasafe.layout.v1'

type Storage = { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function serializeLayout(layout: Layout): string {
  return JSON.stringify(layout, null, 2)
}

export function parseLayoutJson(text: string): { ok: true; layout: Layout } | { ok: false; error: string } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' }
  }
  const l = data as Partial<Layout> | null
  const okNum = (n: unknown) => typeof n === 'number' && Number.isFinite(n)
  if (
    !l ||
    l.version !== 1 ||
    !l.origin ||
    !okNum(l.origin.lat) ||
    !okNum(l.origin.lng) ||
    !l.walkArea ||
    !Array.isArray(l.elements) ||
    !l.roads ||
    !Array.isArray(l.roads.nodes) ||
    !Array.isArray(l.roads.segments)
  ) {
    return { ok: false, error: 'This file is not a MelaSafe layout (version 1).' }
  }
  for (const el of l.elements) {
    if (!el || typeof el.id !== 'string' || !(el.kind in KIND_INFO) || !Array.isArray(el.points)) {
      return { ok: false, error: 'This layout has an element MelaSafe does not understand.' }
    }
  }
  return { ok: true, layout: l as Layout }
}

export function saveLayout(storage: Storage, layout: Layout): void {
  try {
    storage.setItem(STORAGE_KEY, serializeLayout(layout))
  } catch {
    // storage full or blocked (private mode): the editor still works, it just won't survive a reload
  }
}

export function loadLayout(storage: Storage): Layout | null {
  try {
    const text = storage.getItem(STORAGE_KEY)
    if (!text) return null
    const r = parseLayoutJson(text)
    return r.ok ? r.layout : null
  } catch {
    return null
  }
}

// ---------------------------------------------------------------- map drawing

type Geometry =
  | { type: 'Point'; coordinates: [number, number] }
  | { type: 'LineString'; coordinates: [number, number][] }
  | { type: 'Polygon'; coordinates: [number, number][][] }

export type ElementFeature = {
  type: 'Feature'
  properties: { id: string; kind: ElementKind; selected: boolean; label: string; role: GateRole | ''; tag: string }
  geometry: Geometry
}

/** Elements whose id starts with this are only there for the simulator: a reconstruction from a street map (the Chinnaswamy back-test)
 * blocks everything that is not street with thousands of small shapes. Drawn, they would hide the map, so they are not drawn or picked. */
export const MASK_PREFIX = 'mask-'

/** Gate names are drawn on the map from this many gates up. */
export const GATE_TAGS_FROM = 10

export function layoutToFeatures(layout: Layout, selectedId: string | null) {
  const ll = (v: Vec2): [number, number] => {
    const p = toLatLng(v, layout.origin)
    return [p.lng, p.lat]
  }
  const features: ElementFeature[] = []
  // With 10 or more gates (a stadium), each gate carries its short name on the map, "Gate 7".
  const tagGates = layout.elements.filter((e) => e.kind === 'gate').length >= GATE_TAGS_FROM
  for (const el of layout.elements) {
    if (!el.points.length || el.id.startsWith(MASK_PREFIX)) continue
    const shape = KIND_INFO[el.kind].shape
    const coords = el.points.map(ll)
    const geometry: Geometry =
      shape === 'point'
        ? { type: 'Point', coordinates: coords[0] }
        : shape === 'polygon'
          ? { type: 'Polygon', coordinates: [[...coords, coords[0]]] }
          : { type: 'LineString', coordinates: coords }
    features.push({
      type: 'Feature',
      properties: {
        id: el.id,
        kind: el.kind,
        selected: el.id === selectedId,
        label: el.label ?? '',
        role: el.kind === 'gate' ? (el.role ?? 'both') : '',
        tag: tagGates && el.kind === 'gate' ? shortLabel(el.label ?? '') : '',
      },
      geometry,
    })
  }
  // Roads the user drew inside the venue (B15), so they can be seen, picked and deleted.
  for (const seg of layout.roads.segments) {
    if (!isDrawnRoad(seg.id) || seg.points.length < 2) continue
    features.push({
      type: 'Feature',
      properties: { id: seg.id, kind: 'road' as ElementKind, selected: seg.id === selectedId, label: seg.name ?? '', role: '', tag: '' },
      geometry: { type: 'LineString', coordinates: seg.points.map(ll) },
    })
  }
  return { type: 'FeatureCollection' as const, features }
}

/** Draft points and the line joining them, for the shape being drawn. */
export function draftToFeatures(layout: Layout, kind: Tool | null, points: Vec2[]) {
  const ll = (v: Vec2): [number, number] => {
    const p = toLatLng(v, layout.origin)
    return [p.lng, p.lat]
  }
  const coords = points.map(ll)
  const features: { type: 'Feature'; properties: Record<string, never>; geometry: Geometry }[] = coords.map((c) => ({
    type: 'Feature',
    properties: {},
    geometry: { type: 'Point', coordinates: c },
  }))
  if (kind && coords.length >= 2) {
    const line = TOOL_INFO[kind].shape === 'polygon' ? [...coords, coords[0]] : coords
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } })
  }
  return { type: 'FeatureCollection' as const, features }
}

// ---------------------------------------------------------------- drawn roads (B15)

const NODE_SNAP_M = 10 // an end this close to a node joins it
const SPLIT_SNAP_M = 8 // an end this close to a road splits it there
const round1 = (v: number) => Math.round(v * 10) / 10

function freeId(prefix: string, taken: Set<string>): string {
  let n = 1
  while (taken.has(`${prefix}${n}`)) n++
  const id = `${prefix}${n}`
  taken.add(id)
  return id
}

/** Split a polyline at the point nearest `p`; returns both halves, each including the split point. */
function splitPolyline(points: Vec2[], p: Vec2): [Vec2[], Vec2[]] {
  let best = { i: 0, d: Infinity }
  for (let i = 0; i + 1 < points.length; i++) {
    const d = dist(p, closestOnSegment(p, points[i], points[i + 1]))
    if (d < best.d) best = { i, d }
  }
  return [
    [...points.slice(0, best.i + 1), p],
    [p, ...points.slice(best.i + 1)],
  ]
}

/** Add a road the user drew (inside a society or campus, where maps often have none). Ends join
 * a node within 10 m, or split a road within 8 m, or get a new node. Service road, 1 lane. */
export function addRoad(layout: Layout, points: Vec2[], opts: { name?: string; oneway?: boolean } = {}): Layout {
  if (points.length < 2) return layout
  const nodes = [...layout.roads.nodes]
  let segments = [...layout.roads.segments]
  let elements = layout.elements
  const nodeIds = new Set(nodes.map((n) => n.id))
  const segIds = new Set(segments.map((s) => s.id))

  const attach = (p: Vec2): { id: string; p: Vec2 } => {
    let near: RoadNode | null = null
    for (const n of nodes) if (dist(n.p, p) <= NODE_SNAP_M && (!near || dist(n.p, p) < dist(near.p, p))) near = n
    if (near) return { id: near.id, p: near.p }

    const snap = nearestRoadPoint(p, { nodes, segments })
    if (snap && dist(snap.p, p) <= SPLIT_SNAP_M) {
      const at = { x: round1(snap.p.x), y: round1(snap.p.y) }
      const seg = segments.find((s) => s.id === snap.roadId)!
      const id = freeId('drawn-n', nodeIds)
      nodes.push({ id, p: at })
      const [a, b] = splitPolyline(seg.points, at)
      const first = { ...seg, id: freeId(`${seg.id}-`, segIds), to: id, points: a }
      const second = { ...seg, id: freeId(`${seg.id}-`, segIds), from: id, points: b }
      const i = segments.indexOf(seg)
      segments = [...segments.slice(0, i), first, second, ...segments.slice(i + 1)]
      // Drop-offs on the old road move to whichever half they stand on.
      elements = elements.map((e) => {
        if (e.kind !== 'dropoff' || e.roadId !== seg.id || !e.points[0]) return e
        const near = nearestRoadPoint(e.points[0], { nodes: [], segments: [first, second] })
        return { ...e, roadId: near?.roadId ?? first.id }
      })
      return { id, p: at }
    }

    const id = freeId('drawn-n', nodeIds)
    const at = { x: round1(p.x), y: round1(p.y) }
    nodes.push({ id, p: at })
    return { id, p: at }
  }

  const start = attach(points[0])
  const end = attach(points[points.length - 1])
  const road: RoadSegment = {
    id: freeId('drawn-road-', segIds),
    from: start.id,
    to: end.id,
    points: [start.p, ...points.slice(1, -1).map((p) => ({ x: round1(p.x), y: round1(p.y) })), end.p],
    lanes: 1,
    oneway: !!opts.oneway,
    kind: 'service',
    ...(opts.name ? { name: opts.name } : {}),
  }
  return { ...layout, elements, roads: { nodes, segments: [...segments, road] } }
}

/** Remove a road, and any drawn node that no road uses any more. Split roads stay split. */
export function removeRoad(layout: Layout, segmentId: string): Layout {
  const segments = layout.roads.segments.filter((s) => s.id !== segmentId)
  if (segments.length === layout.roads.segments.length) return layout
  const used = new Set(segments.flatMap((s) => [s.from, s.to]))
  const nodes = layout.roads.nodes.filter((n) => used.has(n.id) || !n.id.startsWith('drawn-n'))
  return { ...layout, roads: { nodes, segments } }
}

/** The drawn road nearest `p` within `toleranceM`, or null. */
export function hitRoad(p: Vec2, layout: Layout, toleranceM: number): string | null {
  let best: { id: string; d: number } | null = null
  for (const seg of layout.roads.segments) {
    if (!isDrawnRoad(seg.id)) continue
    for (let i = 0; i + 1 < seg.points.length; i++) {
      const d = dist(p, closestOnSegment(p, seg.points[i], seg.points[i + 1]))
      if (d <= toleranceM && (!best || d < best.d)) best = { id: seg.id, d }
    }
  }
  return best?.id ?? null
}
