// Event plan screen wording (pure, tested).
import type { EventPlan, Layout, PlanTimeItem, Scenario, Vec2 } from '../shared/types'
import { clockAt } from './scenario'

const n = (v: number) => Math.round(v).toLocaleString('en-IN')

/** The crush-risk (or crowded) window from the timeline, if there is one. */
export function crushWindow(timeline: PlanTimeItem[]): { atMin: number; untilMin: number; crush: boolean } | null {
  const item = timeline.find((t) => t.untilMin !== undefined && /crush|crowded/i.test(t.text))
  if (!item || item.untilMin === undefined) return null
  return { atMin: item.atMin, untilMin: item.untilMin, crush: /crush/i.test(item.text) }
}

const VERDICT = { safe: 'Safe for', tight: 'Tight for', unsafe: 'Not safe for' }

/** Over what time the crowd comes: "arriving over 2 hours", "most arriving within 24 minutes" for a rush, or "leaving at once". */
export function arrivalWindowText(scenario: Scenario): string {
  if (scenario.mode === 'exit-all') return 'leaving at once'
  const minutes = scenario.arrivalEndMin - scenario.arrivalStartMin
  if (minutes <= 0) return 'arriving together'
  // A rush puts 60% of people in the middle fifth of the window (arrivalTimes in src/sim/crowd.ts).
  if (scenario.mode === 'rush') return `most arriving within ${Math.max(1, Math.round(minutes * 0.2))} minutes`
  if (minutes < 90) return `arriving over ${Math.round(minutes)} minutes`
  const hours = Math.round((minutes / 60) * 2) / 2
  return `arriving over ${hours} hours`
}

/** The window after "people": " arriving over 2 hours", or ", most arriving within 24 minutes" for a rush. */
export function afterPeople(scenario: Scenario): string {
  const t = arrivalWindowText(scenario)
  return t.startsWith('most') ? `, ${t}` : ` ${t}`
}

/** A limit never shows to the unit (DECISIONS 09:45): to the nearest 10 under 1,000, else the nearest 100. */
const rounded = (v: number) => n(v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100)

/** The safe limit as words: "1,500 to 1,900" from A28's range, or the one figure rounded; null while unknown. */
export function limitText(plan: EventPlan): string | null {
  const r = plan.safeLimitRange
  if (r) return r.low === r.high ? rounded(r.low) : `${rounded(r.low)} to ${rounded(r.high)}`
  return plan.safeLimit !== null ? rounded(plan.safeLimit) : null
}

/** "Not safe for 1,200 people arriving over 2 hours. This layout holds about 700 to 800 in the same time. Crush risk near the main gate, 7:40 to 8:10 PM."
 * The limit is A28's range for the same arrival pace, never "at once". */
export function verdictLine(plan: EventPlan, scenario: Scenario, nearLabel: string, checking = true): string {
  const parts = [`${VERDICT[plan.verdict]} ${n(plan.expectedPeople)} people${afterPeople(scenario)}.`]
  const same = scenario.mode === 'exit-all' ? 'leaving at once' : 'in the same time'
  const limit = limitText(plan)
  if (limit) parts.push(`This layout holds about ${limit} ${same}.`)
  else if (checking) parts.push('Checking how many it holds…')
  const w = crushWindow(plan.timeline)
  if (w) {
    const from = clockAt(scenario.startClock, w.atMin)
    const to = clockAt(scenario.startClock, w.untilMin)
    const range = from.slice(-2) === to.slice(-2) ? `${from.slice(0, -3)} to ${to}` : `${from} to ${to}`
    parts.push(`${w.crush ? 'Crush risk' : 'Crowded'} near ${nearLabel}, ${range}.`)
  }
  // "Tight" can come from the cars, not the crowd (A18's rule): say so, or the line reads as a contradiction.
  if (plan.verdict === 'tight' && plan.overflowCars > 0) {
    parts.push(plan.overflowCars === 1 ? '1 car finds no parking.' : `${n(plan.overflowCars)} cars find no parking.`)
  }
  return parts.join(' ')
}

/** Name of the layout element nearest a point, for "near the main gate". */
export function nearestLabel(layout: Layout, p: Vec2): string {
  let best = ''
  let bestD = Infinity
  for (const e of layout.elements) {
    if (!e.label || e.kind === 'spawn' || e.kind === 'wall') continue
    for (const q of e.points) {
      const d = Math.hypot(q.x - p.x, q.y - p.y)
      if (d < bestD) {
        bestD = d
        best = e.label
      }
    }
  }
  return best ? `the ${best.charAt(0).toLowerCase()}${best.slice(1)}` : 'the busiest spot'
}
