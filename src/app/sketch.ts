// Photo of a paper plan -> layout elements (pure parts, tested). The reading is done by /api/sketch (C10).
import type { GateRole, LayoutElement, Vec2 } from '../shared/types'
import { KIND_INFO } from './editor/editorModel'

export const SKETCH_URL = '/api/sketch'
export const MAX_PHOTO_PX = 1600 // Vercel takes at most 4.5 MB per request

export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

const MIN_POINTS = { line: 2, polygon: 3, point: 1 }
const ROLES: GateRole[] = ['entry', 'exit', 'both']
const okNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/** The usable elements from an /api/sketch reply, with fresh ids. */
export function sketchElements(reply: unknown): LayoutElement[] {
  const raw = (reply as { elements?: unknown } | null)?.elements
  if (!Array.isArray(raw)) return []
  const out: LayoutElement[] = []
  for (const r of raw as Partial<LayoutElement>[]) {
    if (!r || typeof r.kind !== 'string' || !(r.kind in KIND_INFO) || !Array.isArray(r.points)) continue
    const points: Vec2[] = r.points.filter((p) => p && okNum(p.x) && okNum(p.y)).map((p) => ({ x: p.x, y: p.y }))
    const shape = KIND_INFO[r.kind].shape
    if (points.length < MIN_POINTS[shape]) continue
    const el: LayoutElement = {
      id: `${r.kind}-${out.filter((e) => e.kind === r.kind).length + 1}`,
      kind: r.kind,
      points: r.kind === 'gate' ? points.slice(0, 2) : shape === 'point' ? points.slice(0, 1) : points,
    }
    if (r.kind === 'gate') {
      el.role = ROLES.includes(r.role as GateRole) ? r.role : 'both'
      if (okNum(r.width) && r.width > 0) el.width = r.width
    }
    if (r.kind === 'parking') el.capacity = okNum(r.capacity) && r.capacity >= 0 ? Math.round(r.capacity) : 100
    if (typeof r.label === 'string' && r.label.trim()) el.label = r.label.trim()
    out.push(el)
  }
  return out
}

export interface SketchRoad {
  points: Vec2[]
  name?: string
}

/** Road centre lines from an /api/sketch reply (C12), in the same metres frame as the elements.
 * For B15's addRoad. A closed loop comes back as one road whose last point is its first. */
export function sketchRoads(reply: unknown): SketchRoad[] {
  const raw = (reply as { roads?: unknown } | null)?.roads
  if (!Array.isArray(raw)) return []
  const out: SketchRoad[] = []
  for (const r of raw as { points?: unknown; name?: unknown }[]) {
    if (!r || !Array.isArray(r.points)) continue
    const points = (r.points as Partial<Vec2>[]).filter((p) => p && okNum(p.x) && okNum(p.y)).map((p) => ({ x: p.x!, y: p.y! }))
    if (points.length < 2) continue
    const road: SketchRoad = { points }
    if (typeof r.name === 'string' && r.name.trim()) road.name = r.name.trim()
    out.push(road)
  }
  return out
}

/** Shrink a photo to MAX_PHOTO_PX and return it as a JPEG data URL (browser only). */
export async function photoToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_PHOTO_PX)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser cannot resize photos.')
  ctx.fillStyle = '#fff' // transparent PNGs become white paper, not black
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.85)
}
