import type { LadderStep, Layout, Scenario } from '../shared/types'
import { searchLadder, type LadderJob, type LadderRun } from './ladder'
import type { LadderWorkerRequest } from './ladderWorker'
import { poolSize, workerPool } from './pool'

/** `crowdLadder` off the main thread, on up to four workers. After `cancel`, `done` never settles. */
export function startLadder(
  layout: Layout,
  scenario: Scenario,
  onProgress?: (fraction: number) => void,
): { done: Promise<LadderStep[]>; cancel: () => void } {
  const pool = workerPool<LadderJob, LadderRun>(
    () => new Worker(new URL('./ladderWorker.ts', import.meta.url), { type: 'module' }),
    (job) => ({ layout, scenario, job }) satisfies LadderWorkerRequest,
  )
  const done = searchLadder(layout, scenario, poolSize(), pool.run, onProgress).finally(pool.cancel)
  return { done, cancel: pool.cancel }
}
