import type { Layout, RunRange, Scenario } from '../shared/types'
import { MAX_PER_M2 } from './crowd'
import { runSimulation } from './engine'
import { scaleScenario } from './safeLimit'

// One run gives one exact-looking number ("51 minutes at crush risk") that the
// model cannot back up. Several runs, with different random people and a crowd
// 20% smaller and larger, show how far the answer moves.

const FAST = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true }
export const DEFAULT_RUNS = 8
/** Crowd size of each run, in order: 4 at the given crowd, 2 at 80% and 2 at 120% (then the same again). */
const CROWD_FACTORS = [1, 0.8, 1.2, 1, 1, 0.8, 1.2, 1]
/** A peak this close to the ceiling counts as reaching it: the density is averaged over 3 x 3 cells, so
 * one person short in nine full cells reads 7.89. */
const AT_CAP = MAX_PER_M2 - 0.15

/** Fast runs with different seeds and crowd sizes, summarised as how far each number moves. */
export function simulateRange(
  layout: Layout,
  scenario: Scenario,
  opts: { runs?: number; onProgress?: (fraction: number) => void } = {},
): RunRange {
  const runs = Math.max(1, Math.floor(opts.runs ?? DEFAULT_RUNS))
  const metrics = Array.from({ length: runs }, (_, k) => {
    const factor = CROWD_FACTORS[k % CROWD_FACTORS.length]
    const scaled = factor === 1 ? scenario : scaleScenario(scenario, factor)
    const { metrics: m } = runSimulation(layout, { ...scaled, seed: scenario.seed + k }, FAST)
    opts.onProgress?.((k + 1) / runs)
    return m
  })
  const spread = (pick: (m: (typeof metrics)[number]) => number) => {
    const values = metrics.map(pick)
    return { min: Math.min(...values), max: Math.max(...values) }
  }
  return {
    runs,
    crushRuns: metrics.filter((m) => m.minutesAboveDanger >= 1).length,
    minutesAboveDanger: spread((m) => m.minutesAboveDanger),
    maxJamLengthM: spread((m) => m.maxJamLengthM),
    timeToClearMin: spread((m) => m.timeToClearMin),
    peakAtCap: metrics.some((m) => m.peakDensity >= AT_CAP),
  }
}
