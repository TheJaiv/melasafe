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
  /** The limit as the spread over three seeds (A28), rounded: nearest 100, or nearest 10 under 1,000. Show this, not `people`. */
  range?: { low: number; high: number }
}

/** Nearest 100, or nearest 10 under 1,000, so a model's limit never looks exact. */
export function roundLimit(n: number): number {
  if (n < 1000) return Math.round(n / 10) * 10
  return Math.round(n / 100) * 100
}

const EXTRA_SEEDS = 2
const BRACKET = 1.5 // an extra seed only searches this far either side of the first answer
const BRACKET_STEPS = 3

/**
 * Binary search (in log steps) for the largest scale factor f in [0.05, 4] whose
 * fast run has no minute at or above the danger density. If f = 0.05 is already
 * unsafe the layout itself is the problem and the limit is 0. Then two more seeds
 * each search near that answer, and `range` is the lowest and highest of the three.
 */
export function safeLimit(layout: Layout, scenario: Scenario, onProgress?: (fraction: number) => void): SafeLimit {
  let runs = 0
  const total = MAX_RUNS + EXTRA_SEEDS * (BRACKET_STEPS + 2)
  const isSafe = (seed: number, f: number) => {
    runs++
    const ok = runSimulation(layout, { ...scaleScenario(scenario, f), seed }, FAST).metrics.minutesAboveDanger === 0
    onProgress?.(Math.min(1, runs / total))
    return ok
  }
  if (!isSafe(scenario.seed, F_MIN)) return { people: 0, runs, range: { low: 0, high: 0 } }
  let lo = F_MIN
  let hi = F_MAX
  for (let step = 1; step < MAX_RUNS; step++) {
    const mid = Math.sqrt(lo * hi)
    if (isSafe(scenario.seed, mid)) lo = mid
    else hi = mid
  }
  const factors = [lo]
  for (let k = 1; k <= EXTRA_SEEDS; k++) {
    const seed = scenario.seed + k
    let a = Math.max(F_MIN, lo / BRACKET)
    let b = Math.min(F_MAX, lo * BRACKET)
    if (!isSafe(seed, a)) factors.push(a)
    else if (isSafe(seed, b)) factors.push(b)
    else {
      for (let step = 0; step < BRACKET_STEPS; step++) {
        const mid = Math.sqrt(a * b)
        if (isSafe(seed, mid)) a = mid
        else b = mid
      }
      factors.push(a)
    }
  }
  const people = factors.map((f) => expectedPeople(scaleScenario(scenario, f)))
  return {
    people: people[0],
    runs,
    range: { low: roundLimit(Math.min(...people)), high: roundLimit(Math.max(...people)) },
  }
}
