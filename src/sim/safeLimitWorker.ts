import type { Layout, Scenario } from '../shared/types'
import type { PoolReply } from './pool'
import { isSafe, type LimitRun } from './safeLimit'

// One of the safe-limit workers: answers one question at a time (`safeLimit.ts`).

export interface SafeLimitWorkerRequest {
  layout: Layout
  scenario: Scenario
  job: LimitRun
}

const reply = (message: PoolReply<boolean>) => self.postMessage(message)

self.onmessage = (event: MessageEvent<SafeLimitWorkerRequest>) => {
  const { layout, scenario, job } = event.data
  try {
    reply({ type: 'done', result: isSafe(layout, scenario, job) })
  } catch (error) {
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
