// Why a plan is "Tight" (B48): the word alone, beside a safe number above the crowd, read as a contradiction. Pure, tested.
import { DENSITY_AMBER, type EventPlan, type Metrics, type Scenario } from '../shared/types'
import { crushWindow, limitText, timeRange } from './eventPlanView'

const n = (v: number) => Math.round(v).toLocaleString('en-IN')

/** The car queue from which the plan is at best "Tight", as in src/sim/eventPlan.ts (tight.test.ts holds the two together). */
export const JAM_TIGHT_M = 200

export type TightCause = 'crush' | 'crowded' | 'cars' | 'queue'

/** Everything that makes this run less than fine, the crowd first. Empty when it is fine. Same rule as the plan's verdict. */
export function tightCauses(m: Pick<Metrics, 'minutesAboveDanger' | 'peakDensity' | 'maxJamLengthM'>, overflowCars: number): TightCause[] {
  return [
    ...(m.minutesAboveDanger > 0 ? ['crush' as const] : m.peakDensity >= DENSITY_AMBER ? ['crowded' as const] : []),
    ...(overflowCars > 0 ? ['cars' as const] : []),
    ...(m.maxJamLengthM >= JAM_TIGHT_M ? ['queue' as const] : []),
  ]
}

/** The biggest crowd the safe number allows; null while it is not known. The top of the range, so nothing is called over it that may fit. */
export const safeTop = (plan: Pick<EventPlan, 'safeLimit' | 'safeLimitRange'>): number | null => plan.safeLimitRange?.high ?? plan.safeLimit

const and = (parts: string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`)
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** The line under "Tight": "Everyone fits, but it gets crowded, 6:56 to 7:21 PM.", "Everyone fits, but 82 cars find no parking."
 * Null for any other verdict. */
export function tightReason(plan: EventPlan, metrics: Metrics, scenario: Scenario): string | null {
  if (plan.verdict !== 'tight') return null
  const w = crushWindow(plan.timeline)
  const when = w ? `, ${timeRange(scenario, w.atMin, w.untilMin)}` : ''
  const words: Record<TightCause, string> = {
    crush: `there is under a minute of crush risk${when}`,
    crowded: `it gets crowded${when}`,
    cars: plan.overflowCars === 1 ? '1 car finds no parking' : `${n(plan.overflowCars)} cars find no parking`,
    queue: `cars queue for about ${n(Math.round(metrics.maxJamLengthM / 10) * 10)} m`,
  }
  const why = and(tightCauses(metrics, plan.overflowCars).map((c) => words[c]))
  if (!why) return null
  const top = safeTop(plan)
  if (top !== null && plan.expectedPeople > top) return `This is over the safe number (about ${limitText(plan)}), and ${why}.`
  const fits = (plan.safeLimitRange?.low ?? plan.safeLimit ?? 0) >= plan.expectedPeople
  return `${fits ? `Everyone fits, but ${why}` : capital(why)}.`
}
