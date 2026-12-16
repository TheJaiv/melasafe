// Several workers sharing a list of jobs that do not depend on each other (Fix it, "If more come").

import { UPDATED_MESSAGE } from './workerError'

/** What a pool worker posts back. */
export type PoolReply<R> =
  | { type: 'progress'; fraction: number }
  | { type: 'done'; result: R }
  | { type: 'error'; message: string }

/** One job on worker number `worker`. */
export type RunJob<J, R> = (worker: number, job: J, onProgress: (fraction: number) => void) => Promise<R>

/** More workers than this gain little: a laptop has about four fast cores. Pushkar on an M5 with 10 cores (A40): the safe limit took 8.7 s
 * on 4, 9.7 s on 6 and 10 s on 8; Make it safer 47 s on 4 and 41 s on 8. */
const MAX_WORKERS = 4

/** How many workers to use: up to four, leaving one core for the page. */
export function poolSize(): number {
  return Math.max(1, Math.min(MAX_WORKERS, (navigator.hardwareConcurrency || 2) - 1))
}

/** Hands `jobs` to `workers` workers, each taking the next one when it is free. Results come back in the
 * order of `jobs`, whatever order they finish in. `weights` says how long each job is against the others,
 * for `onProgress` (0 to 1). No DOM here, so tests can call it. */
export async function shareJobs<J, R>(
  jobs: J[],
  weights: number[],
  workers: number,
  run: RunJob<J, R>,
  onProgress?: (fraction: number) => void,
): Promise<R[]> {
  const total = weights.reduce((a, b) => a + b, 0)
  const share = jobs.map(() => 0)
  const report = (j: number, fraction: number) => {
    share[j] = fraction
    onProgress?.(share.reduce((sum, s, i) => sum + s * weights[i], 0) / total)
  }
  const results: R[] = []
  let next = 0
  const work = async (worker: number) => {
    while (next < jobs.length) {
      const j = next++
      results[j] = await run(worker, jobs[j], (fraction) => report(j, fraction))
      report(j, 1)
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(workers, jobs.length)) }, (_, w) => work(w)))
  return results
}

/** Workers made by `create` as they are first needed. Each takes the request `request(job)` and answers with
 * `PoolReply`. After `cancel` they are gone and no promise from `run` settles. */
export function workerPool<J, R>(create: () => Worker, request: (job: J) => unknown): { run: RunJob<J, R>; cancel: () => void } {
  const workers: Worker[] = []
  let stopped = false
  const cancel = () => {
    stopped = true
    for (const w of workers) w?.terminate()
  }
  const run: RunJob<J, R> = (i, job, progress) =>
    new Promise<R>((resolve, reject) => {
      if (stopped) return
      const worker = (workers[i] ??= create())
      worker.onmessage = (event: MessageEvent<PoolReply<R>>) => {
        const reply = event.data
        if (reply.type === 'progress') progress(reply.fraction)
        else if (reply.type === 'error') reject(new Error(reply.message))
        else resolve(reply.result)
      }
      worker.onerror = () => reject(new Error(UPDATED_MESSAGE))
      worker.postMessage(request(job))
    })
  return { run, cancel }
}
