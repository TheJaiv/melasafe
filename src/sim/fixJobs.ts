import type { FixResult, Layout, Scenario } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from './engine'
import { candidateFixes, eventFixes, pickBest, tryCandidate, tryEventFix, type TriedFix } from './fixit'
import { shareJobs, type RunJob } from './pool'
import { score } from './score'

// `findBestFixes` cut into jobs that do not depend on each other, so several workers can
// share them. Same runs, same order when put back together, so the same answer.
// Nothing here touches `Worker`: `findFixesInWorker.ts` does, and tests call the jobs directly.

/** `base`: the run of the layout as it is. `candidate`: one change from `candidateFixes`. `event`: one of `eventFixes`, which are sized
 * from the safe limit. */
export type FixJob = { type: 'base' } | { type: 'candidate'; index: number } | { type: 'event'; index: number; limit: number }

export type FixJobResult =
  | { type: 'base'; baseScore: number; problems: number; danger: boolean }
  | { type: 'tried'; tried: TriedFix }
  | { type: 'skipped' }

export function runFixJob(layout: Layout, scenario: Scenario, job: FixJob): FixJobResult {
  if (job.type === 'candidate') return { type: 'tried', tried: tryCandidate(layout, scenario, candidateFixes(layout)[job.index]) }
  if (job.type === 'event') return { type: 'tried', tried: tryEventFix(scenario, eventFixes(layout, scenario, job.limit)[job.index]) }
  const { metrics, warnings } = runSimulation(layout, scenario, { ...DEFAULT_SIM_OPTIONS, fast: true })
  return { type: 'base', baseScore: score(metrics), problems: warnings?.length ?? 0, danger: metrics.minutesAboveDanger > 0 }
}

export interface FixSearchResult {
  fixes: FixResult[]
  /** Score of the layout as it is, from the same kind of run, to show "x% lower" against. */
  baseScore: number
}

/** Every job, the layout as it is first. Then the order `findBestFixes` tries the changes in, so ties rank the same. */
export function fixJobs(layout: Layout, scenario: Scenario, limit: number): FixJob[] {
  return [
    { type: 'base' },
    ...candidateFixes(layout).map((_, index): FixJob => ({ type: 'candidate', index })),
    ...eventFixes(layout, scenario, limit).map((_, index): FixJob => ({ type: 'event', index, limit })),
  ]
}

/** Hands the jobs to `workers` workers, each taking the next one when it is free. `run` does one job
 * on worker number `worker`. `limit` is the safe limit's `people`. `onProgress` gets 0 to 1. */
export async function searchFixes(
  layout: Layout,
  scenario: Scenario,
  limit: number,
  k: number,
  workers: number,
  run: RunJob<FixJob, FixJobResult>,
  onProgress?: (fraction: number) => void,
): Promise<FixSearchResult> {
  const jobs = fixJobs(layout, scenario, limit)
  let danger = true
  const runOrSkip: typeof run = async (worker, job, progress) => {
    // An event with no crush needs no change to the event itself.
    if (job.type === 'event' && !danger) return { type: 'skipped' }
    const result = await run(worker, job, progress)
    if (result.type === 'base') danger = result.danger
    return result
  }
  const [base, ...rest] = await shareJobs(jobs, jobs.map(() => 1), workers, runOrSkip, onProgress)
  if (base.type !== 'base') throw new Error('Fix it lost the first job')
  const tried = rest.flatMap((r, i) => (r.type === 'tried' && (base.danger || jobs[i + 1].type === 'candidate') ? [r.tried] : []))
  return { fixes: pickBest(tried, base.baseScore, base.problems, k), baseScore: base.baseScore }
}
