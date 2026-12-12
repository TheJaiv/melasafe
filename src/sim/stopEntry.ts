import type { PlanPost, Scenario } from '../shared/types'
import { arrivalTimes } from './crowd'
import { expectedPeople, scaleScenario } from './safeLimit'
import { TWO_WHEELER_PEOPLE } from './traffic'

// A rule a gate volunteer can follow with no control room (task A30): "if more than N have gone in by T,
// close for 5 minutes". N is how many of the largest safe crowd would have come by then.

export type StopCheck = NonNullable<PlanPost['stopEntry']>[number]

/** Minutes after the start as clock words, "7:40 PM"; no start time means 6 PM (as the app's `clockAt`). */
export function clockWords(startClock: string | undefined, atMin: number): string {
  const [hours, mins] = (/^\d{1,2}:\d{2}$/.test(startClock ?? '') ? startClock! : '18:00').split(':').map(Number)
  const t = (((hours * 60 + mins + Math.round(atMin)) % 1440) + 1440) % 1440
  const h = Math.floor(t / 60)
  return `${h % 12 === 0 ? 12 : h % 12}:${String(t % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

/** Check times across the arrival window, with the count by then through a gate that takes `share` (0 to 1)
 * of the crowd, when the whole crowd is `limit` people arriving at the scenario's pace. Empty for an event
 * where everyone leaves, or with no safe crowd to count from. */
export function stopEntryChecks(scenario: Scenario, limit: number, share: number): StopCheck[] {
  const expected = expectedPeople(scenario)
  const window = scenario.arrivalEndMin - scenario.arrivalStartMin
  if (scenario.mode === 'exit-all' || !(limit > 0) || !(share > 0) || !(expected > 0) || !(window > 0)) return []

  const safe = scaleScenario(scenario, limit / expected)
  const arrivals = [
    { times: arrivalTimes(safe, safe.walkers, true), each: 1 },
    { times: arrivalTimes(safe, safe.cars), each: safe.peoplePerCar },
    { times: arrivalTimes(safe, safe.twoWheelers), each: TWO_WHEELER_PEOPLE },
  ]
  const count = window < 30 ? 3 : window < 180 ? 4 : 5
  const step = limit < 2000 ? 10 : 50

  const checks: StopCheck[] = []
  for (let k = 1; k <= count; k++) {
    const atMin = Math.round(scenario.arrivalStartMin + (window * k) / count)
    const byThen = arrivals.reduce((sum, a) => sum + a.each * a.times.filter((t) => t <= atMin * 60).length, 0)
    const people = Math.round((byThen * share) / step) * step
    const byClock = clockWords(scenario.startClock, atMin)
    if (people > 0 && checks.at(-1)?.byClock !== byClock) checks.push({ byClock, people })
  }
  return checks
}
