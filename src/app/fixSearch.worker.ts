// Fix it search off the main thread (it takes a minute on a big venue). Lane A's findBestFixes does the
// work; this app worker also sends the quick-check score of the layout as it is, so the list can show
// "x% lower" against the same kind of run, and the app can stop it with worker.terminate().
import { DEFAULT_SIM_OPTIONS, type FixResult, type Layout, type Scenario } from '../shared/types'
import { runSimulation } from '../sim/engine'
import { findBestFixes } from '../sim/fixit'
import { score } from '../sim/score'

export type FixSearchRequest = {
  layout: Layout
  scenario: Scenario
  k: number
}
export type FixSearchReply =
  { type: 'progress'; fraction: number } | { type: 'done'; fixes: FixResult[]; baseScore: number } | { type: 'error'; message: string }

const reply = (message: FixSearchReply) => self.postMessage(message)

self.onmessage = (event: MessageEvent<FixSearchRequest>) => {
  const { layout, scenario, k } = event.data
  try {
    const base = runSimulation(layout, scenario, {
      ...DEFAULT_SIM_OPTIONS,
      fast: true,
    })
    reply({ type: 'progress', fraction: 0.03 })
    const fixes = findBestFixes(layout, scenario, k, (f) => reply({ type: 'progress', fraction: 0.03 + 0.97 * f }))
    reply({ type: 'done', fixes, baseScore: score(base.metrics) })
  } catch (error) {
    reply({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    })
  }
}
