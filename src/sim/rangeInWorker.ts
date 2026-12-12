import type { Layout, RunRange, Scenario } from '../shared/types'
import type { RangeWorkerReply, RangeWorkerRequest } from './rangeWorker'
import { UPDATED_MESSAGE } from './workerError'

/** `simulateRange` off the main thread: it takes several seconds. `onProgress` gets 0 to 1. */
export function simulateRangeInWorker(
  layout: Layout,
  scenario: Scenario,
  opts: { runs?: number; onProgress?: (fraction: number) => void } = {},
): Promise<RunRange> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./rangeWorker.ts', import.meta.url), { type: 'module' })
    const fail = (message: string) => {
      worker.terminate()
      reject(new Error(message))
    }
    worker.onmessage = (event: MessageEvent<RangeWorkerReply>) => {
      const reply = event.data
      if (reply.type === 'progress') opts.onProgress?.(reply.fraction)
      else if (reply.type === 'error') fail(reply.message)
      else {
        worker.terminate()
        resolve(reply.range)
      }
    }
    worker.onerror = () => fail(UPDATED_MESSAGE)
    worker.postMessage({ layout, scenario, runs: opts.runs } satisfies RangeWorkerRequest)
  })
}
