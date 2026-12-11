import type { Layout, Scenario, SimOptions, SimResult } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { mockSimulate } from './mock'

// Public entry point of the simulation lane. The app calls only this (through
// the Web Worker from task A06). Until the real engine lands it returns the mock.

export function simulate(layout: Layout, scenario: Scenario, options: SimOptions = DEFAULT_SIM_OPTIONS): SimResult {
  void options
  return mockSimulate(layout, scenario)
}

export { mockSimulate }
