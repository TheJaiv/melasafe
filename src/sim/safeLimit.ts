import type { Layout, Scenario } from '../shared/types'
import { runSimulation } from './engine'
import { TWO_WHEELER_PEOPLE } from './traffic'

// The first number an organiser or the police ask for: how many people this
// layout holds at once without any place reaching crush-risk density.

const F_MIN = 0.05
const F_MAX = 4
const MAX_RUNS = 7
const FAST = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true }

/** Everyone the scenario brings: walkers plus people in cars and on two-wheelers, counted the way traffic.ts counts them. */
export function expectedPeople(scenario: Scenario): number {
  const picksUp = scenario.mode === 'exit-all' // cars wait for people instead of unloading them
  const byVehicle = picksUp ? 0 : scenario.cars * scenario.peoplePerCar + scenario.twoWheelers * TWO_WHEELER_PEOPLE
  return scenario.walkers + byVehicle
}

/** The scenario with walkers, cars and two-wheelers all multiplied by `f`. */
export function scaleScenario(scenario: Scenario, f: number): Scenario {
  const scale = (n: number) => Math.round(n * f)
  return { ...scenario, walkers: scale(scenario.walkers), cars: scale(scenario.cars), twoWheelers: scale(scenario.twoWheelers) }
}

export interface SafeLimit {
  people: number
  runs: number
}

/**
 * Binary search (in log steps) for the largest scale factor f in [0.05, 4] whose
 * fast run has no minute at or above the danger density. Seven runs at most. If
 * f = 0.05 is already unsafe the layout itself is the problem and the limit is 0.
 */
export function safeLimit(layout: Layout, scenario: Scenario, onProgress?: (fraction: number) => void): SafeLimit {
  let runs = 0
  const safe = (f: number) => {
    runs++
    const ok = runSimulation(layout, scaleScenario(scenario, f), FAST).metrics.minutesAboveDanger === 0
    onProgress?.(runs / MAX_RUNS)
    return ok
  }
  if (!safe(F_MIN)) return { people: 0, runs }
  let lo = F_MIN
  let hi = F_MAX
  while (runs < MAX_RUNS) {
    const mid = Math.sqrt(lo * hi)
    if (safe(mid)) lo = mid
    else hi = mid
  }
  return { people: expectedPeople(scaleScenario(scenario, lo)), runs }
}
