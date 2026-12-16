// Event plan screen wording (pure, tested).
import type { EventPlan, Layout, PlanSign, PlanTimeItem, Scenario, Vec2 } from '../shared/types'
import { clockAt } from './scenario'

const n = (v: number) => Math.round(v).toLocaleString('en-IN')

/** The crush-risk (or crowded) window from the timeline, if there is one. */
export function crushWindow(timeline: PlanTimeItem[]): { atMin: number; untilMin: number; crush: boolean } | null {
  const item = timeline.find((t) => t.untilMin !== undefined && /crush|crowded/i.test(t.text))
  if (!item || item.untilMin === undefined) return null
  return { atMin: item.atMin, untilMin: item.untilMin, crush: /crush/i.test(item.text) }
}

const VERDICT = { safe: 'Safe for', tight: 'Tight for', unsafe: 'Not safe for' }
const VERDICT_WORD = { safe: 'Safe', tight: 'Tight', unsafe: 'Not safe' }

/** "5:51 to 7:30 AM", or "11:50 AM to 12:10 PM" across noon. */
export function timeRange(scenario: Scenario, atMin: number, untilMin: number): string {
  const from = clockAt(scenario.startClock, atMin)
  const to = clockAt(scenario.startClock, untilMin)
  return from.slice(-2) === to.slice(-2) ? `${from.slice(0, -3)} to ${to}` : `${from} to ${to}`
}

export interface VerdictCard {
  word: string
  /** "for 6,700 people, most arriving within 24 minutes" */
  crowd: string
  /** null while it is unknown and no longer being worked out. 'checking' while it is. */
  limit: string | null
  risk: { label: string; text: string } | null
  cause: string | null
  /** The crowd's own line when the parking is the main cause (A33). */
  crowdLine?: string | null
  parking: string | null
}

/** The verdict line's facts as separate rows, for the card at the top of the plan (B25). */
export function verdictCard(plan: EventPlan, scenario: Scenario, nearLabel: string, checking: boolean): VerdictCard {
  const limit = limitText(plan)
  const w = crushWindow(plan.timeline)
  return {
    word: VERDICT_WORD[plan.verdict],
    crowd: `for ${n(plan.expectedPeople)} people${afterPeople(scenario)}`,
    limit: limit ? `About ${limit} people ${limitPace(scenario)}` : checking ? 'checking' : null,
    risk: w ? { label: w.crush ? 'Crush risk' : 'Crowded', text: `Near ${nearLabel}, ${timeRange(scenario, w.atMin, w.untilMin)}` } : null,
    cause: plan.limitBecause ?? null,
    crowdLine: plan.crowdNote ?? null,
    // When the parking is the main cause, the cause row already says how many cars find no space.
    parking: plan.overflowCars > 0 && !plan.crowdNote ? (plan.overflowCars === 1 ? '1 car finds no parking.' : `${n(plan.overflowCars)} cars find no parking.`) : null,
  }
}

/** Up to three things to do, each taken from a line the plan already has. Nothing here is new advice. */
export function nextActions(plan: EventPlan, scenario: Scenario): string[] {
  const actions: string[] = []
  const w = crushWindow(plan.timeline)
  const risky = w && plan.timeline.find((t) => t.atMin === w.atMin && t.untilMin === w.untilMin)
  if (w && risky) actions.push(`${timeRange(scenario, w.atMin, w.untilMin)}: ${risky.text.replace(/\. Have every volunteer in place before this$/, '')}`)
  const people = plan.posts.reduce((a, p) => a + p.people, 0)
  if (people > 0) {
    const ready = plan.timeline.find((t) => /volunteer in place/i.test(t.text))
    const then = ready === risky ? 'when it starts to pack' : 'when arrivals are busiest'
    const by = ready ? ` before ${clockAt(scenario.startClock, ready.atMin)}, ${then}` : ''
    actions.push(`Have ${n(people)} volunteers in place${by}.`)
  }
  if (plan.overflowCars > 0) {
    actions.push(`${n(plan.overflowCars)} cars will not fit: ask guests to share cars or come by auto, or find more parking nearby.`)
  }
  if (actions.length < 3 && plan.barricades.length > 0) {
    actions.push(`Put up the ${plan.barricades.length === 1 ? 'barricade' : `${plan.barricades.length} barricades`} marked on the map.`)
  }
  return actions.slice(0, 3)
}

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

/** "people coming over the same 2 hours": what the safe number counts. Never "at once" (DECISIONS, Sat 09:45): it is a crowd that
 * arrives as this one does, not how many stand there together. */
export function limitPace(scenario: Scenario): string {
  if (scenario.mode === 'exit-all') return 'leaving at once'
  const minutes = scenario.arrivalEndMin - scenario.arrivalStartMin
  if (minutes <= 0) return 'arriving together'
  // The smaller crowds it was found with rush too, so the whole window would promise too little: evenly, more fit in it.
  if (scenario.mode === 'rush') return `if most arrive within the same ${Math.max(1, Math.round(minutes * 0.2))} minutes`
  if (minutes < 90) return `coming over the same ${Math.round(minutes)} minutes`
  return `coming over the same ${Math.round((minutes / 60) * 2) / 2} hours`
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

/** "Not safe for 1,200 people arriving over 2 hours. This layout holds about 700 to 800 people coming over the same 2 hours. Crush risk near the main gate, 7:40 to 8:10 PM."
 * The limit is A28's range for the same arrival pace, never "at once". */
/** `headline`: the quick check's own words ("No crush risk found in this rough check"), so paper never says more than its screen (B39). */
export function verdictLine(plan: EventPlan, scenario: Scenario, nearLabel: string, checking = true, headline?: string): string {
  const who = `${n(plan.expectedPeople)} people${afterPeople(scenario)}.`
  const parts = [headline ? `${headline}, for ${who}` : `${VERDICT[plan.verdict]} ${who}`]
  const limit = limitText(plan)
  // B48's words, as on the screens (B47 brought the papers in line).
  if (limit) parts.push(`This layout holds about ${limit} people ${limitPace(scenario)}.`)
  else if (checking) parts.push('Checking how many it holds…')
  const w = crushWindow(plan.timeline)
  if (w) parts.push(`${w.crush ? 'Crush risk' : 'Crowded'} near ${nearLabel}, ${timeRange(scenario, w.atMin, w.untilMin)}.`)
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
    // The map's buildings and a place's outline walls (B30, B37) are not names an organiser would use (B36).
    if (!e.label || e.kind === 'spawn' || e.kind === 'wall' || e.id.startsWith('mask-building-') || e.id.startsWith('mask-outline-')) continue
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

export interface SignGroup {
  label: string
  audience: PlanSign['audience']
  signs: PlanSign[]
}

/** Banners that say the same thing to the same people, together, in the plan's order. */
export function groupSigns(signs: PlanSign[]): SignGroup[] {
  const groups: SignGroup[] = []
  for (const s of signs) {
    const g = groups.find((x) => x.label === s.label && x.audience === s.audience)
    if (g) g.signs.push(s)
    else groups.push({ label: s.label, audience: s.audience, signs: [s] })
  }
  return groups
}
