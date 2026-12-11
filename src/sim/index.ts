import type { Layout, Scenario, SimOptions, SimResult } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from './engine'
import { mockSimulate } from './mock'
import { runInWorker } from './runInWorker'

// Public entry point of the simulation lane. In the app call `runInWorker`:
// `simulate` takes seconds and would freeze the page.

export function simulate(layout: Layout, scenario: Scenario, options: SimOptions = DEFAULT_SIM_OPTIONS): SimResult {
  return runSimulation(layout, scenario, options)
}

export { mockSimulate, runInWorker }
