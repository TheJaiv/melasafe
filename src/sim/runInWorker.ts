import type { Layout, Scenario, SimOptions, SimResult } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import type { WorkerReply, WorkerRequest } from './worker'

/** Runs the simulation off the main thread. `onProgress` gets 0 to 1. */
export function runInWorker(
  layout: Layout,
  scenario: Scenario,
  options: SimOptions = DEFAULT_SIM_OPTIONS,
  onProgress?: (fraction: number) => void,
): Promise<SimResult> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    const fail = (message: string) => {
      worker.terminate()
      reject(new Error(message))
    }
    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      const reply = event.data
      if (reply.type === 'progress') onProgress?.(reply.fraction)
      else if (reply.type === 'error') fail(reply.message)
      else {
        worker.terminate()
        resolve(reply.result)
      }
    }
    worker.onerror = (event) => fail(event.message || 'The simulation could not start.')
    worker.postMessage({ layout, scenario, options } satisfies WorkerRequest)
  })
}
