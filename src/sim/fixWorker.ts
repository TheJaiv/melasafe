import type { Layout, Scenario } from '../shared/types'
import { runFixJob, type FixJob, type FixJobResult } from './fixJobs'

// One of the Fix it workers: does one job at a time (`fixJobs.ts`).

export interface FixWorkerRequest {
  layout: Layout
  scenario: Scenario
  job: FixJob
}

export type FixWorkerReply =
  | { type: 'progress'; fraction: number }
  | { type: 'done'; result: FixJobResult }
  | { type: 'error'; message: string }

const reply = (message: FixWorkerReply) => self.postMessage(message)

self.onmessage = (event: MessageEvent<FixWorkerRequest>) => {
  const { layout, scenario, job } = event.data
  try {
    const result = runFixJob(layout, scenario, job, (fraction) => reply({ type: 'progress', fraction }))
    reply({ type: 'done', result })
  } catch (error) {
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
