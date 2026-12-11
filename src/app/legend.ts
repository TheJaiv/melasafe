// Map key wording (pure, tested): where people come from, and what the gates are for.
import type { Layout, Vec2 } from '../shared/types'

/** "From the ghats (Brahma Temple Road, no cars)" -> "From the ghats", short enough for a map tag. */
export function shortLabel(label: string): string {
  return label.replace(/\s*\(.*\)\s*$/, '').trim()
}

export function spawnTags(layout: Layout): { id: string; label: string; p: Vec2 }[] {
  return layout.elements
    .filter((e) => e.kind === 'spawn' && e.points.length > 0)
    .map((e) => ({ id: e.id, label: e.label ? shortLabel(e.label) : 'People come from here', p: e.points[0] }))
}

export function gateRoles(layout: Layout): { both: number; entry: number; exit: number } {
  const n = { both: 0, entry: 0, exit: 0 }
  for (const e of layout.elements) if (e.kind === 'gate') n[e.role ?? 'both']++
  return n
}
