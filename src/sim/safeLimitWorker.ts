import type { Layout, Scenario } from '../shared/types'
import { safeLimit, type SafeLimit } from './safeLimit'

export interface SafeLimitWorkerRequest {
  layout: Layout
  scenario: Scenario
}

export type SafeLimitWorkerReply =
  | { type: 'progress'; fraction: number }
  | { type: 'done'; limit: SafeLimit }
  | { type: 'error'; message: string }

const reply = (message: SafeLimitWorkerReply) => self.postMessage(message)

self.onmessage = (event: MessageEvent<SafeLimitWorkerRequest>) => {
  const { layout, scenario } = event.data
  try {
    reply({ type: 'done', limit: safeLimit(layout, scenario, (fraction) => reply({ type: 'progress', fraction })) })
  } catch (error) {
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
