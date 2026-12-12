import type { Layout, Scenario, SimOptions, SimResult } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from './engine'
import { mockSimulate } from './mock'
import { applyFix, applyHolding, applyStagger, candidateFixes, findBestFixes, staggerFix } from './fixit'
import { findFixesInWorker, startFixSearch } from './findFixesInWorker'
import { crowdLadder } from './ladder'
import { startLadder } from './ladderInWorkers'
import { planSigns, walkRoute } from './signs'
import { planBarricades, planPosts, verifyBarricades } from './barricades'
import { buildEventPlan } from './eventPlan'
import { expectedPeople, safeLimit } from './safeLimit'
import { safeLimitInWorker } from './safeLimitInWorker'
import { simulateRange } from './range'
import { simulateRangeInWorker } from './rangeInWorker'
import { runInWorker } from './runInWorker'
import { score } from './score'

// Public entry point of the simulation lane. In the app call `runInWorker`:
// `simulate` takes seconds and would freeze the page.

export function simulate(layout: Layout, scenario: Scenario, options: SimOptions = DEFAULT_SIM_OPTIONS): SimResult {
  return runSimulation(layout, scenario, options)
}

// Fix it: `startFixSearch` in the app (it can be cancelled), `findBestFixes` in scripts and tests.
export { applyFix, applyHolding, applyStagger, buildEventPlan, candidateFixes, findBestFixes, findFixesInWorker, expectedPeople, mockSimulate, planBarricades, planPosts, planSigns, verifyBarricades, runInWorker, safeLimit, safeLimitInWorker, score, simulateRange, simulateRangeInWorker, staggerFix, startFixSearch, startLadder, crowdLadder, walkRoute }
