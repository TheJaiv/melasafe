import type { Layout, Scenario, SimOptions, SimResult } from '../shared/types'
import { runSimulation } from './engine'

export interface WorkerRequest {
  layout: Layout
  scenario: Scenario
  options: SimOptions
}

export type WorkerReply =
  | { type: 'progress'; fraction: number }
  | { type: 'done'; result: SimResult }
  | { type: 'error'; message: string }

const reply = (message: WorkerReply, transfer: Transferable[] = []) => self.postMessage(message, { transfer })

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { layout, scenario, options } = event.data
  try {
    const result = runSimulation(layout, scenario, options, (fraction) => reply({ type: 'progress', fraction }))
    const buffers = result.frames.flatMap((f) => [f.people.buffer, f.cars.buffer, f.peopleDensity.buffer])
    reply({ type: 'done', result }, buffers as ArrayBuffer[])
  } catch (error) {
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
