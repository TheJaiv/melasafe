import type { Metrics } from '../shared/types'

/** How unsafe a run was, in one number. Lower is safer. Time at crush risk
 * counts most, then how packed the worst spot was (above amber), then the
 * longest car queue, then how long it took for everyone to clear. */
export function score(m: Metrics): number {
  return 100 * m.minutesAboveDanger + 10 * Math.max(0, m.peakDensity - 3) + 0.05 * m.maxJamLengthM + m.timeToClearMin
}
