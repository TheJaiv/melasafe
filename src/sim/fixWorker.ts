import type { Layout, Scenario } from '../shared/types'
import { runFixJob, type FixJob, type FixJobResult } from './fixJobs'
import type { PoolReply } from './pool'

// One of the Fix it workers: does one job at a time (`fixJobs.ts`).

export interface FixWorkerRequest {
  layout: Layout
  scenario: Scenario
  job: FixJob
}

const reply = (message: PoolReply<FixJobResult>) => self.postMessage(message)

self.onmessage = (event: MessageEvent<FixWorkerRequest>) => {
  const { layout, scenario, job } = event.data
  try {
    reply({ type: 'done', result: runFixJob(layout, scenario, job) })
  } catch (error) {
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
