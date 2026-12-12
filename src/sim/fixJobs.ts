import type { FixResult, Layout, Scenario } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from './engine'
import { candidateFixes, pickBest, tryCandidate, tryEventFixes, type TriedFix } from './fixit'
import { score } from './score'

// `findBestFixes` cut into jobs that do not depend on each other, so several workers can
// share them. Same runs, same order when put back together, so the same answer.
// Nothing here touches `Worker`: `findFixesInWorker.ts` does, and tests call the jobs directly.

/** `events`: the run of the layout as it is, then the fixes that need the safe limit.
 * `candidate`: one change from `candidateFixes`. */
export type FixJob = { type: 'events' } | { type: 'candidate'; index: number }

export type FixJobResult =
  | { type: 'events'; baseScore: number; problems: number; tried: TriedFix[] }
  | { type: 'candidate'; tried: TriedFix }

export function runFixJob(layout: Layout, scenario: Scenario, job: FixJob, onProgress?: (fraction: number) => void): FixJobResult {
  if (job.type === 'candidate') return { type: 'candidate', tried: tryCandidate(layout, scenario, candidateFixes(layout)[job.index]) }
  const before = runSimulation(layout, scenario, { ...DEFAULT_SIM_OPTIONS, fast: true })
  onProgress?.(0.2)
  const tried =
    before.metrics.minutesAboveDanger > 0 ? tryEventFixes(layout, scenario, onProgress && ((f) => onProgress(0.2 + 0.8 * f))) : []
  return { type: 'events', baseScore: score(before.metrics), problems: before.warnings?.length ?? 0, tried }
}

export interface FixSearchResult {
  fixes: FixResult[]
  /** Score of the layout as it is, from the same kind of run, to show "x% lower" against. */
  baseScore: number
}

/** The events job takes about as long as this many candidate runs (23 s against 5 s on Pushkar). */
const EVENTS_WEIGHT = 4

/** Hands the jobs to `workers` workers, each taking the next one when it is free. `run` does one job
 * on worker number `worker`. `onProgress` gets 0 to 1. */
export async function searchFixes(
  layout: Layout,
  k: number,
  workers: number,
  run: (worker: number, job: FixJob, onProgress: (fraction: number) => void) => Promise<FixJobResult>,
  onProgress?: (fraction: number) => void,
): Promise<FixSearchResult> {
  // The long job goes first, so it is not left running alone at the end.
  const jobs: FixJob[] = [{ type: 'events' }, ...candidateFixes(layout).map((_, index): FixJob => ({ type: 'candidate', index }))]
  const weights = jobs.map((job) => (job.type === 'events' ? EVENTS_WEIGHT : 1))
  const total = weights.reduce((a, b) => a + b, 0)
  const share = jobs.map(() => 0)
  const report = (j: number, fraction: number) => {
    share[j] = fraction
    onProgress?.(share.reduce((sum, s, i) => sum + s * weights[i], 0) / total)
  }
  const results: FixJobResult[] = []
  let next = 0
  const work = async (worker: number) => {
    while (next < jobs.length) {
      const j = next++
      results[j] = await run(worker, jobs[j], (fraction) => report(j, fraction))
      report(j, 1)
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(workers, jobs.length)) }, (_, w) => work(w)))

  const [events, ...candidates] = results
  if (events.type !== 'events') throw new Error('Fix it lost the first job')
  // Candidates first, then the event fixes: the order `findBestFixes` tries them in, so ties rank the same.
  const tried = [...candidates.flatMap((r) => (r.type === 'candidate' ? [r.tried] : [])), ...events.tried]
  return { fixes: pickBest(tried, events.baseScore, events.problems, k), baseScore: events.baseScore }
}
