import type { Layout, Scenario } from '../shared/types'
import { ladderRun, type LadderJob, type LadderRun } from './ladder'
import type { PoolReply } from './pool'

// One of the "If more come" workers: does one run at a time (`ladder.ts`).

export interface LadderWorkerRequest {
  layout: Layout
  scenario: Scenario
  job: LadderJob
}

const reply = (message: PoolReply<LadderRun>) => self.postMessage(message)

self.onmessage = (event: MessageEvent<LadderWorkerRequest>) => {
  const { layout, scenario, job } = event.data
  try {
    reply({ type: 'done', result: ladderRun(layout, scenario, job) })
  } catch (error) {
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
