import type { Layout, RunRange, Scenario } from '../shared/types'
import { simulateRange } from './range'

export interface RangeWorkerRequest {
  layout: Layout
  scenario: Scenario
  runs?: number
}

export type RangeWorkerReply =
  | { type: 'progress'; fraction: number }
  | { type: 'done'; range: RunRange }
  | { type: 'error'; message: string }

const reply = (message: RangeWorkerReply) => self.postMessage(message)

self.onmessage = (event: MessageEvent<RangeWorkerRequest>) => {
  const { layout, scenario, runs } = event.data
  try {
    reply({ type: 'done', range: simulateRange(layout, scenario, { runs, onProgress: (fraction) => reply({ type: 'progress', fraction }) }) })
  } catch (error) {
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
