import type { Layout, Scenario } from '../shared/types'
import { searchFixes, type FixJob, type FixJobResult, type FixSearchResult } from './fixJobs'
import type { FixWorkerRequest } from './fixWorker'
import { poolSize, workerPool } from './pool'
import { startSafeLimit } from './safeLimitInWorker'

export interface FixSearchHandle {
  done: Promise<FixSearchResult>
  /** Stops every worker. `done` then never settles. */
  cancel: () => void
}

/** `findBestFixes` off the main thread, spread over up to four workers (one core is left for the page). It takes several seconds. The
 * safe limit comes from the plan's own search when that was for the same layout and scenario (A40). `onProgress` gets 0 to 1. */
export function startFixSearch(layout: Layout, scenario: Scenario, k = 3, onProgress?: (fraction: number) => void): FixSearchHandle {
  const limit = startSafeLimit(layout, scenario)
  const pool = workerPool<FixJob, FixJobResult>(
    () => new Worker(new URL('./fixWorker.ts', import.meta.url), { type: 'module' }),
    (job) => ({ layout, scenario, job }) satisfies FixWorkerRequest,
  )
  const cancel = () => {
    limit.cancel()
    pool.cancel()
  }
  const done = limit.done.then(({ people }) => searchFixes(layout, scenario, people, k, poolSize(), pool.run, onProgress)).finally(cancel)
  return { done, cancel }
}
