// Pure editor logic (no React, no MapLibre) so it runs in Node tests.
import { toLatLng } from '../../shared/geo'
import type { ElementKind, GateRole, Layout, LayoutElement, RoadNetwork, Vec2 } from '../../shared/types'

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

/** How each gate use is drawn on the map (colour, plus a dashed line for exits so it does not rely on colour alone) and explained in the legend. */
export const GATE_STYLE: Record<GateRole, { label: string; meaning: string; color: string; dashed: boolean }> = {
  entry: { label: 'Entry gate', meaning: 'People walk in here only.', color: '#6b4c9a', dashed: false },
  exit: { label: 'Exit gate', meaning: 'People walk out here only.', color: '#9a5b13', dashed: true },
  both: { label: 'In and out gate', meaning: 'Used both ways.', color: '#2f6690', dashed: false },
}

const MIN_POINTS = { line: 2, polygon: 3, point: 1 }

/** True once the draft has as many points as this kind can take (gates and points finish by themselves). */
export function draftIsFull(kind: ElementKind, count: number): boolean {
  return (kind === 'gate' && count >= 2) || (KIND_INFO[kind].shape === 'point' && count >= 1)
}

export function canFinish(kind: ElementKind, count: number): boolean {
  return count >= MIN_POINTS[KIND_INFO[kind].shape]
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
  properties: { id: string; kind: ElementKind; selected: boolean; label: string; role: GateRole | '' }
  geometry: Geometry
}

export function layoutToFeatures(layout: Layout, selectedId: string | null) {
  const ll = (v: Vec2): [number, number] => {
    const p = toLatLng(v, layout.origin)
    return [p.lng, p.lat]
  }
  const features: ElementFeature[] = []
  for (const el of layout.elements) {
    if (!el.points.length) continue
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
      properties: { id: el.id, kind: el.kind, selected: el.id === selectedId, label: el.label ?? '', role: el.kind === 'gate' ? (el.role ?? 'both') : '' },
      geometry,
    })
  }
  return { type: 'FeatureCollection' as const, features }
}

/** Draft points and the line joining them, for the shape being drawn. */
export function draftToFeatures(layout: Layout, kind: ElementKind | null, points: Vec2[]) {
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
    const line = KIND_INFO[kind].shape === 'polygon' ? [...coords, coords[0]] : coords
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: line } })
  }
  return { type: 'FeatureCollection' as const, features }
}
