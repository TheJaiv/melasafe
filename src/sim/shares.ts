import type { Layout } from '../shared/types'

/** The part of the people on foot who arrive at each "Where people come from" point, 0 to 1, by element id (A35). `share` is a
 * relative weight: 3 at one point and 1 at another give 0.75 and 0.25. Unset counts as 1. All at 0 says nothing, so equal. */
export function spawnShares(layout: Layout): Map<string, number> {
  const points = layout.elements.filter((e) => e.kind === 'spawn' && e.points.length > 0)
  const weights = points.map((e) => (e.share !== undefined && Number.isFinite(e.share) && e.share >= 0 ? e.share : 1))
  const total = weights.reduce((sum, w) => sum + w, 0)
  return new Map(points.map((e, i) => [e.id, total > 0 ? weights[i] / total : 1 / points.length]))
}

/** True when the arrival points do not all get the same number of people. */
export function sharesDiffer(layout: Layout): boolean {
  const all = [...spawnShares(layout).values()]
  return all.some((s) => Math.abs(s - all[0]) > 1e-9)
}
