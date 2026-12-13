// What each page of the results has to say, in a few words, for the strip that is always on screen (pure, tested).
import type { EventPlan, Metrics, Scenario } from '../../shared/types'
import { factorText } from '../ladderText'

const n = (v: number) => Math.round(v).toLocaleString('en-IN')

export const PAGES = [
  { id: 'result', name: 'Result', does: 'Is it safe, and the crowd moving on the map' },
  { id: 'safer', name: 'Make it safer', does: 'Try changes and see before and after' },
  { id: 'more', name: 'If more come', does: 'The same place with up to 3 times the people' },
  { id: 'day', name: 'On the day', does: 'Where volunteers, banners and barricades go, and when' },
  { id: 'papers', name: 'Papers', does: 'Police letter, report, plan, banners and cards to print' },
  { id: 'share', name: 'Share', does: 'A WhatsApp message and a link to this plan' },
  { id: 'how', name: 'How we know', does: 'The numbers, what we assumed, and sources' },
] as const
export type ResultsPage = (typeof PAGES)[number]['id']

const plural = (count: number, one: string, many = `${one}s`) => `${n(count)} ${count === 1 ? one : many}`

/** "16 volunteers, 14 banners, 7 barricades", leaving out what there is none of. */
export function dayFinding(plan: EventPlan): string {
  const people = plan.posts.reduce((a, p) => a + p.people, 0)
  const parts = [
    people > 0 ? plural(people, 'volunteer') : '',
    plan.signs.length ? plural(plan.signs.length, 'banner') : '',
    plan.barricades.length ? plural(plan.barricades.length, 'barricade') : '',
  ].filter(Boolean)
  return parts.length ? parts.slice(0, 2).join(', ') : 'Hour by hour'
}

/** Where the crowd stops being fine. Undefined ladder: still being worked out. */
export function moreFinding(plan: EventPlan): string {
  const steps = plan.ladder
  if (!steps) return 'Working…'
  if (steps.length === 0) return 'Not worked out'
  const bad = steps.findIndex((s) => s.crushRuns > 0)
  if (bad < 0) return `Fine up to ${factorText(steps[steps.length - 1].factor)}`
  if (bad === 0) return 'Too many already'
  return `Crush risk at ${factorText(steps[bad].factor)}`
}

export function saferFinding(metrics: Metrics, checked?: { before: number; after: number } | null): string {
  if (checked) return `${n(checked.before)} to ${n(checked.after)} min at risk`
  if (metrics.minutesAboveDanger <= 0) return 'Nothing to fix'
  return metrics.minutesAboveDanger < 1 ? 'Under 1 min at risk' : `${n(metrics.minutesAboveDanger)} min at crush risk`
}

/** The speed that shows the whole event in about 25 to 60 seconds. `speeds` are simulated minutes a second. */
export function wholeRunSpeed(scenario: Pick<Scenario, 'durationMin'>, speeds: readonly number[]): number {
  return [...speeds].reverse().find((s) => scenario.durationMin / s >= 25) ?? speeds[0]
}

/** The reason line in a few words, big and small, read from the simulator's own sentence (`limitBecause`). The sentence itself is on
 * How we know. Null for a sentence this does not know: then nothing is said here. */
export function shortCause(text: string | null): { big: string; small: string } | null {
  if (!text) return null
  const spot = text.match(/busiest spot, .+?, reaches ([\d.]+) people per m² \(crush risk starts at ([\d.]+)\)/)
  if (spot) return { big: `${spot[1]} people per m²`, small: `at the fullest; crush risk starts at ${spot[2]}` }
  const queue = text.match(/about (\S+) people a minute reach .+, which lets in (\S+) a minute/)
  if (queue) return { big: `${queue[1]} come, ${queue[2]} get in`, small: 'each minute, at the peak' }
  const gate = text.match(/about (\S+) people a minute.* against (\S+) /)
  // Everyone leaving at once: the same line, the other way round.
  if (gate && /against \S+ leaving at the peak/.test(text)) return { big: `${gate[2]} leave, ${gate[1]} fit`, small: 'through the way out, each minute' }
  if (gate) return { big: `${gate[2]} come, ${gate[1]} fit`, small: 'through the way in, each minute' }
  const cars = text.match(/^Parking: .*? ([\d,]+) (?:cars )?find no space/)
  if (cars) return { big: `${cars[1]} cars too many`, small: 'for the parking drawn' }
  return null
}
