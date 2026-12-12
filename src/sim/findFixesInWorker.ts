import type { FixResult, Layout, Scenario } from '../shared/types'
import { searchFixes, type FixJob, type FixJobResult, type FixSearchResult } from './fixJobs'
import type { FixWorkerRequest } from './fixWorker'
import { poolSize, workerPool } from './pool'

export interface FixSearchHandle {
  done: Promise<FixSearchResult>
  /** Stops every worker. `done` then never settles. */
  cancel: () => void
}

/** `findBestFixes` off the main thread, spread over up to four workers (one core is left for the page).
 * It takes several seconds. `onProgress` gets 0 to 1. */
export function startFixSearch(layout: Layout, scenario: Scenario, k = 3, onProgress?: (fraction: number) => void): FixSearchHandle {
  const pool = workerPool<FixJob, FixJobResult>(
    () => new Worker(new URL('./fixWorker.ts', import.meta.url), { type: 'module' }),
    (job) => ({ layout, scenario, job }) satisfies FixWorkerRequest,
  )
  const done = searchFixes(layout, k, poolSize(), pool.run, onProgress).finally(pool.cancel)
  return { done, cancel: pool.cancel }
}

/** `startFixSearch` when only the fixes are wanted and nothing needs to stop it. */
export function findFixesInWorker(
  layout: Layout,
  scenario: Scenario,
  k = 3,
  onProgress?: (fraction: number) => void,
): Promise<FixResult[]> {
  return startFixSearch(layout, scenario, k, onProgress).done.then((r) => r.fixes)
}
