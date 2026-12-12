// Map key wording (pure, tested): where people come from, and what the gates are for.
import type { Layout, Vec2 } from '../shared/types'
import { sharesDiffer, spawnShares } from '../sim/shares'

/** "From the ghats (Brahma Temple Road, no cars)" -> "From the ghats", short enough for a map tag. */
export function shortLabel(label: string): string {
  return label.replace(/\s*\(.*\)\s*$/, '').trim()
}

/** `part` is the percentage of people on foot who arrive there, only when the points do not all get the same (A35). */
export function spawnTags(layout: Layout): { id: string; label: string; p: Vec2; part?: string }[] {
  const shares = sharesDiffer(layout) ? spawnShares(layout) : null
  return layout.elements
    .filter((e) => e.kind === 'spawn' && e.points.length > 0)
    .map((e) => ({
      id: e.id,
      label: e.label ? shortLabel(e.label) : 'People come from here',
      p: e.points[0],
      ...(shares && { part: `${Math.round((shares.get(e.id) ?? 0) * 100)}%` }),
    }))
}

export function gateRoles(layout: Layout): { both: number; entry: number; exit: number } {
  const n = { both: 0, entry: 0, exit: 0 }
  for (const e of layout.elements) if (e.kind === 'gate') n[e.role ?? 'both']++
  return n
}

/** Where people are going, each name once. Shapes whose id starts with `mask-` are only for the simulator and are left out. */
export function targetNames(layout: Layout): string[] {
  const names = layout.elements.filter((e) => e.kind === 'target' && !e.id.startsWith('mask-')).map((e) => shortLabel(e.label || 'target'))
  return [...new Set(names)]
}

/** Where people come from, each name once (a stadium has many points per metro station). */
export function spawnNames(layout: Layout): string[] {
  return [...new Set(spawnTags(layout).map((s) => s.label))]
}
