import type { FixResult, Layout, Scenario } from '../shared/types'
import type { FixWorkerReply, FixWorkerRequest } from './fixWorker'

/** `findBestFixes` off the main thread: it takes several seconds. `onProgress` gets 0 to 1. */
export function findFixesInWorker(
  layout: Layout,
  scenario: Scenario,
  k = 3,
  onProgress?: (fraction: number) => void,
): Promise<FixResult[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./fixWorker.ts', import.meta.url), { type: 'module' })
    const fail = (message: string) => {
      worker.terminate()
      reject(new Error(message))
    }
    worker.onmessage = (event: MessageEvent<FixWorkerReply>) => {
      const reply = event.data
      if (reply.type === 'progress') onProgress?.(reply.fraction)
      else if (reply.type === 'error') fail(reply.message)
      else {
        worker.terminate()
        resolve(reply.fixes)
      }
    }
    worker.onerror = (event) => fail(event.message || 'Fix it could not start.')
    worker.postMessage({ layout, scenario, k } satisfies FixWorkerRequest)
  })
}
