import type { Layout, Scenario, SimOptions, SimResult } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import type { WorkerReply, WorkerRequest } from './worker'
import { UPDATED_MESSAGE } from './workerError'

/** Runs the simulation off the main thread. `onProgress` gets 0 to 1. After `cancel` the worker is gone and `done` never settles. */
export function startRun(
  layout: Layout,
  scenario: Scenario,
  options: SimOptions = DEFAULT_SIM_OPTIONS,
  onProgress?: (fraction: number) => void,
): { done: Promise<SimResult>; cancel: () => void } {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  const done = new Promise<SimResult>((resolve, reject) => {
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
    worker.onerror = () => fail(UPDATED_MESSAGE)
  })
  worker.postMessage({ layout, scenario, options } satisfies WorkerRequest)
  return { done, cancel: () => worker.terminate() }
}
