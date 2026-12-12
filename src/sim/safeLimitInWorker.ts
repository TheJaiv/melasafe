import type { Layout, Scenario } from '../shared/types'
import type { SafeLimit } from './safeLimit'
import type { SafeLimitWorkerReply, SafeLimitWorkerRequest } from './safeLimitWorker'

/** `safeLimit` off the main thread: it takes several seconds. `onProgress` gets 0 to 1. */
export function safeLimitInWorker(layout: Layout, scenario: Scenario, onProgress?: (fraction: number) => void): Promise<SafeLimit> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./safeLimitWorker.ts', import.meta.url), { type: 'module' })
    const fail = (message: string) => {
      worker.terminate()
      reject(new Error(message))
    }
    worker.onmessage = (event: MessageEvent<SafeLimitWorkerReply>) => {
      const reply = event.data
      if (reply.type === 'progress') onProgress?.(reply.fraction)
      else if (reply.type === 'error') fail(reply.message)
      else {
        worker.terminate()
        resolve(reply.limit)
      }
    }
    worker.onerror = (event) => fail(event.message || 'The safe limit could not be worked out.')
    worker.postMessage({ layout, scenario } satisfies SafeLimitWorkerRequest)
  })
}
