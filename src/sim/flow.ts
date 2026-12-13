import type { Layout, LayoutElement, Scenario } from '../shared/types'
import { arrivalTimes, DWELL_SEC } from './crowd'
import { GATE_FLOW_PER_M } from './grid'
import { TWO_WHEELER_PEOPLE } from './traffic'

// How many people a minute the scenario brings at its busiest, and what the
// gates can pass. Used to size the plan's volunteers and to say what limits it.

export const PEAK_WINDOW_MIN = 5
/** People a minute that one metre of gate passes (the model's own figure, the Green Guide's 82 a minute). */
export const GATE_PEOPLE_PER_MIN_PER_M = GATE_FLOW_PER_M * 60

/** Arrivals by the minute they come in. */
function arrivalsByMinute(scenario: Scenario, by: 'people' | 'cars'): Map<number, number> {
  const bucket = new Map<number, number>()
  const add = (times: Float64Array, each: number) => times.forEach((t) => bucket.set(Math.floor(t / 60), (bucket.get(Math.floor(t / 60)) ?? 0) + each))
  if (by === 'cars') {
    add(arrivalTimes(scenario, scenario.cars), 1)
  } else {
    add(arrivalTimes(scenario, scenario.walkers, true), 1)
    add(arrivalTimes(scenario, scenario.cars), scenario.peoplePerCar)
    add(arrivalTimes(scenario, scenario.twoWheelers), TWO_WHEELER_PEOPLE)
  }
  return bucket
}

/** The busiest PEAK_WINDOW_MIN minutes of arrivals, as { from, people }. */
export function busiestArrivals(scenario: Scenario, by: 'people' | 'cars' = 'people'): { from: number; people: number } | null {
  const bucket = arrivalsByMinute(scenario, by)
  if (bucket.size === 0) return null
  const first = Math.min(...bucket.keys())
  const last = Math.max(...bucket.keys())
  let best: { from: number; people: number } | null = null
  for (let from = first; from <= Math.max(first, last - PEAK_WINDOW_MIN + 1); from++) {
    let people = 0
    for (let m = from; m < from + PEAK_WINDOW_MIN; m++) people += bucket.get(m) ?? 0
    if (!best || people > best.people) best = { from, people }
  }
  return best && best.people > 0 ? best : null
}

/** The same with the people who leave by the same way counted too (A39): each goes back out when their time inside is up
 * (DWELL_SEC, the model's own figure). `served`: no more than this many a minute leave, when people queue inside to be let
 * through. People a minute each way, in the busiest 5 minutes of both together. */
export function busiestBothWays(scenario: Scenario, served = Infinity): { arriving: number; leaving: number } {
  const bucket = arrivalsByMinute(scenario, 'people')
  const stay = DWELL_SEC / 60
  const inWindow = (from: number) => {
    let people = 0
    for (let m = from; m < from + PEAK_WINDOW_MIN; m++) people += bucket.get(m) ?? 0
    return people / PEAK_WINDOW_MIN
  }
  let best = { arriving: 0, leaving: 0 }
  for (const from of bucket.keys()) {
    const now = { arriving: inWindow(from), leaving: Math.min(served, inWindow(from - stay)) }
    if (now.arriving + now.leaving > best.arriving + best.leaving) best = now
  }
  return best
}

/** People a minute through the busiest 5 minutes, or 0 with no arrivals. */
export function peakPerMin(scenario: Scenario): number {
  return (busiestArrivals(scenario)?.people ?? 0) / PEAK_WINDOW_MIN
}

/** Cars a minute through the busiest 5 minutes, or 0 with no cars. */
export function peakCarsPerMin(scenario: Scenario): number {
  return (busiestArrivals(scenario, 'cars')?.people ?? 0) / PEAK_WINDOW_MIN
}

/** Clear width of a gate in metres: `width`, else the drawn length. */
export function gateWidth(gate: LayoutElement): number {
  if (gate.width !== undefined) return gate.width
  let n = 0
  for (let i = 1; i < gate.points.length; i++) n += Math.hypot(gate.points[i].x - gate.points[i - 1].x, gate.points[i].y - gate.points[i - 1].y)
  return n
}

/** The gates the crowd comes through: entry gates, or exit gates when everyone is leaving. */
export function crowdGates(layout: Layout, scenario: Scenario): LayoutElement[] {
  const leaving = scenario.mode === 'exit-all'
  return layout.elements.filter((e) => e.kind === 'gate' && e.points.length >= 2 && (leaving ? e.role !== 'entry' : e.role !== 'exit'))
}
