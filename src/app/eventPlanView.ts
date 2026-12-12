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

/** "Not safe for 1,200 people. This layout holds about 800 at once. Crush risk near the main gate, 7:40 to 8:10 PM." */
export function verdictLine(plan: EventPlan, scenario: Scenario, nearLabel: string, checking = true): string {
  const parts = [`${VERDICT[plan.verdict]} ${n(plan.expectedPeople)} people.`]
  const r = plan.safeLimitRange // A28: a range, rounded, never the exact figure
  if (r) parts.push(r.low === r.high ? `This layout holds about ${n(r.low)} at once.` : `This layout holds about ${n(r.low)} to ${n(r.high)} at once.`)
  else if (plan.safeLimit !== null) parts.push(`This layout holds about ${n(plan.safeLimit)} at once.`)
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
