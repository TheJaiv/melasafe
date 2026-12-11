import type { FixResult, Layout, Scenario } from '../shared/types'
import { findBestFixes } from './fixit'

export interface FixWorkerRequest {
  layout: Layout
  scenario: Scenario
  k: number
}

export type FixWorkerReply =
  | { type: 'progress'; fraction: number }
  | { type: 'done'; fixes: FixResult[] }
  | { type: 'error'; message: string }

const reply = (message: FixWorkerReply) => self.postMessage(message)

self.onmessage = (event: MessageEvent<FixWorkerRequest>) => {
  const { layout, scenario, k } = event.data
  try {
    const fixes = findBestFixes(layout, scenario, k, (fraction) => reply({ type: 'progress', fraction }))
    reply({ type: 'done', fixes })
  } catch (error) {
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
