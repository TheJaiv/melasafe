// Plan image on the map (B14): pure parts, tested. The map layer and the panel are in PlanOverlay.tsx.
//
// Frames. The local frame is x east, y north, in metres. The frame /api/sketch answers in is the same
// directions but centred on the image and not turned: x right, y up (ai/advisor/sketch.py, `0.5 - v`).
// `rotationDeg` turns the image clockwise as seen on the map. `aspect` is pixel width / pixel height.
import type { Layout, LayoutElement, Vec2 } from '../shared/types'
import { addRoad } from './editor/editorModel'
import { sketchElements } from './sketch'

const RAD = Math.PI / 180

/** A point in metres around the image centre (x right, y up) as a point in the layout frame. */
export function imageToLocal(p: Vec2, center: Vec2, rotationDeg: number): Vec2 {
  const c = Math.cos(rotationDeg * RAD)
  const s = Math.sin(rotationDeg * RAD)
  // clockwise on a map with y up: (1, 0) turned by 90 degrees becomes (0, -1)
  return { x: center.x + p.x * c + p.y * s, y: center.y - p.x * s + p.y * c }
}

/** Corners top-left, top-right, bottom-right, bottom-left of the image, in local metres. */
export function overlayCorners(center: Vec2, widthM: number, aspect: number, rotationDeg: number): Vec2[] {
  const hw = widthM / 2
  const hh = widthM / aspect / 2
  return [
    { x: -hw, y: hh },
    { x: hw, y: hh },
    { x: hw, y: -hh },
    { x: -hw, y: -hh },
  ].map((p) => imageToLocal(p, center, rotationDeg))
}

/** True when `p` is inside the quadrilateral (any order of turning). */
export function insideCorners(p: Vec2, corners: Vec2[]): boolean {
  let inside = false
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const a = corners[i]
    const b = corners[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

// ---------------------------------------------------------------- reading the plan with the AI

const okNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

function readPoint(p: unknown): Vec2 | null {
  if (Array.isArray(p) && okNum(p[0]) && okNum(p[1])) return { x: p[0], y: p[1] }
  const o = p as { x?: unknown; y?: unknown } | null
  if (o && okNum(o.x) && okNum(o.y)) return { x: o.x, y: o.y }
  return null
}

/** The usable roads from an /api/sketch reply. C12 sends `[x, y]` pairs; `{x, y}` points are accepted too. */
export function readRoads(reply: unknown): { points: Vec2[]; name?: string }[] {
  const raw = (reply as { roads?: unknown } | null)?.roads
  if (!Array.isArray(raw)) return []
  const out: { points: Vec2[]; name?: string }[] = []
  for (const r of raw as ({ points?: unknown; name?: unknown } | null)[]) {
    if (!r || !Array.isArray(r.points)) continue
    const points = r.points.map(readPoint)
    if (points.length < 2 || points.some((p) => !p)) continue
    const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim() : undefined
    out.push({ points: points as Vec2[], ...(name ? { name } : {}) })
  }
  return out
}

const round2 = (v: number) => Math.round(v * 100) / 100

function freeId(kind: string, taken: Set<string>): string {
  let n = 1
  while (taken.has(`${kind}-${n}`)) n++
  const id = `${kind}-${n}`
  taken.add(id)
  return id
}

/**
 * Add what the AI read to the layout. Points arrive around the image centre; they are turned and moved
 * with the image's placement. Ids are made fresh (the reply numbers them from 1). Roads go in through addRoad.
 * Nothing already drawn is touched.
 */
export function placeReadPlan(
  layout: Layout,
  reply: unknown,
  center: Vec2,
  rotationDeg: number,
): { layout: Layout; added: number; roads: number } {
  const place = (p: Vec2): Vec2 => {
    const q = imageToLocal(p, center, rotationDeg)
    return { x: round2(q.x), y: round2(q.y) }
  }
  const taken = new Set(layout.elements.map((e) => e.id))
  const elements: LayoutElement[] = sketchElements(reply).map((e) => ({
    ...e,
    id: freeId(e.kind, taken),
    points: e.points.map(place),
  }))
  const roads = readRoads(reply)
  if (!elements.length && !roads.length) return { layout, added: 0, roads: 0 }

  let next: Layout = { ...layout, elements: [...layout.elements, ...elements] }
  for (const r of roads) next = addRoad(next, r.points.map(place), r.name ? { name: r.name } : {})
  return { layout: next, added: elements.length, roads: roads.length }
}
