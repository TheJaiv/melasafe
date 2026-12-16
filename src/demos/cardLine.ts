import { crushWindow, limitText, timeRange } from '../app/eventPlanView'
import type { EventPlan, Scenario } from '../shared/types'

const n = (v: number) => Math.round(v).toLocaleString('en-IN')

/** A demo's result in one line for its card (B46), from the same plan the demo opens with:
 * "Not safe: holds about 1,700 of 6,700; crush risk 5:51 to 7:30 AM". */
export function cardLine(plan: EventPlan, scenario: Scenario): string {
  const word = { safe: 'Safe', tight: 'Tight', unsafe: 'Not safe' }[plan.verdict]
  const limit = limitText(plan)
  const w = crushWindow(plan.timeline)
  const people = n(plan.expectedPeople)
  const short = (plan.safeLimitRange?.high ?? plan.safeLimit ?? Infinity) < plan.expectedPeople
  const holds = !limit ? `${people} people` : short ? `holds about ${limit} of ${people}` : `${people} people, holds about ${limit}`
  const cars = plan.overflowCars > 0 && plan.verdict === 'tight' ? `${n(plan.overflowCars)} cars find no parking` : ''
  // "Tight" has under a minute at crush risk in all (B48), spread over this window.
  const risk = w?.crush ? (plan.verdict === 'tight' ? 'under a minute of crush risk,' : 'crush risk') : 'crowded'
  const when = w ? `${risk} ${timeRange(scenario, w.atMin, w.untilMin)}` : ''
  return `${word}: ${[holds, cars, when].filter(Boolean).join('; ')}`
}
