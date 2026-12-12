import type { FixResult, Layout, Scenario } from '../shared/types'
import { searchFixes, type FixJob, type FixJobResult, type FixSearchResult } from './fixJobs'
import type { FixWorkerReply, FixWorkerRequest } from './fixWorker'

/** More than this gains nothing: the safe-limit job is then what everyone waits for. */
const MAX_WORKERS = 4

export interface FixSearchHandle {
  done: Promise<FixSearchResult>
  /** Stops every worker. `done` then never settles. */
  cancel: () => void
}

/** `findBestFixes` off the main thread, spread over up to four workers (one core is left for the page).
 * It takes several seconds. `onProgress` gets 0 to 1. */
export function startFixSearch(layout: Layout, scenario: Scenario, k = 3, onProgress?: (fraction: number) => void): FixSearchHandle {
  const workers: Worker[] = []
  let stopped = false
  const cancel = () => {
    stopped = true
    for (const w of workers) w?.terminate()
  }

  const run = (i: number, job: FixJob, progress: (fraction: number) => void) =>
    new Promise<FixJobResult>((resolve, reject) => {
      if (stopped) return
      const worker = (workers[i] ??= new Worker(new URL('./fixWorker.ts', import.meta.url), { type: 'module' }))
      worker.onmessage = (event: MessageEvent<FixWorkerReply>) => {
        const reply = event.data
        if (reply.type === 'progress') progress(reply.fraction)
        else if (reply.type === 'error') reject(new Error(reply.message))
        else resolve(reply.result)
      }
      worker.onerror = (event) => reject(new Error(event.message || 'Fix it could not start.'))
      worker.postMessage({ layout, scenario, job } satisfies FixWorkerRequest)
    })

  const count = Math.max(1, Math.min(MAX_WORKERS, (navigator.hardwareConcurrency || 2) - 1))
  const done = searchFixes(layout, k, count, run, onProgress).finally(cancel)
  return { done, cancel }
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
