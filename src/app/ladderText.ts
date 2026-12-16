// "If more come" wording (A29), pure and tested.
import type { LadderStep } from '../shared/types'
import { clockAt } from './scenario'

const n = (v: number) => Math.round(v).toLocaleString('en-IN')

/** "2×", "1.5×". */
export const factorText = (f: number) => `${f}×`

/** "7 to 12", "0", "under 1": how far the minutes at crush risk move across the rung's runs. */
export function minutesText({ min, max }: LadderStep['minutesAboveDanger']): string {
  const one = (v: number) => (v > 0 && v < 1 ? 'under 1' : n(v))
  return one(min) === one(max) ? one(min) : `${one(min)} to ${one(max)}`
}

/** "; it starts near the platform 2" when the crush starts somewhere other than the worst spot (A33). */
const startsText = (s: LadderStep, worst: string) => (s.where && s.where !== worst ? `; it starts near ${s.where}` : '')

const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** The safe number as the page shows it, with its range (Infinity while it is not known), and whether the plan itself is Tight. */
export interface SafeNumber {
  low: number
  top: number
  text: string
  tight: boolean
}

export type Rung = 'crush' | 'over' | 'tight' | 'fine'

/** How a crowd of this size does (B48). Without a run at crush risk it is still not "Fine" when it is over the safe number, inside its
 * range, or the same or a bigger crowd than one the plan already calls Tight. */
export function rungOf(s: LadderStep, safe: SafeNumber | undefined): Rung {
  if (s.crushRuns > 0) return 'crush'
  if (!safe) return 'fine'
  return s.people > safe.top ? 'over' : safe.tight || s.people > safe.low ? 'tight' : 'fine'
}

function riskText(s: LadderStep, startClock: string | undefined, worst?: string): string {
  const near = s.where ? ` near ${s.where}` : ''
  const from = s.firstCrushAtMin === undefined ? '' : ` from ${clockAt(startClock, s.firstCrushAtMin)}`
  return worst ? `crush risk${from}, worst near ${worst}${startsText(s, worst)}` : `crush risk${near}${from}`
}

/** The line above the table: up to where the venue is fine, and where and when it first is not. `worst` is the verdict's
 * own place (A33), so both name the same worst spot; where the crush starts is added when it differs. */
/** `safe`: the safe number (B48). A crowd above it is never called fine, even when no run of it had a full minute at crush risk. */
export function ladderSummary(steps: LadderStep[], startClock: string | undefined, worst?: string, safe?: SafeNumber): string {
  if (steps.length === 0) return ''
  const bad = steps.findIndex((s) => s.crushRuns > 0)
  const over = steps.findIndex((s) => rungOf(s, safe) === 'over')
  // Up to here no run crushed; "Fine" only if none of those crowds is Tight either.
  const fine = (upTo: number) => (steps.slice(0, upTo).some((s) => rungOf(s, safe) === 'tight') ? 'No crush risk' : 'Fine')
  if (over >= 0 && (bad < 0 || over < bad)) {
    const s = steps[over]
    const before = over > 0 ? steps[over - 1].factor : 0
    const name = s.factor === 1 ? 'the claimed crowd' : factorText(s.factor)
    const start = !before ? capital(name) : `${fine(over)} ${before === 1 ? 'at the claimed crowd' : `up to about ${factorText(before)} the claim`}; ${name}`
    const then = bad < 0 ? 'no run had a full minute at crush risk' : `from ${factorText(steps[bad].factor)}, ${riskText(steps[bad], startClock, worst)}`
    return `${start} is over the safe number (about ${safe!.text}); ${then}.`
  }
  if (bad < 0) return `${fine(steps.length)} even at ${factorText(steps[steps.length - 1].factor)} the claim, the most tried: no run had a full minute at crush risk.`
  const s = steps[bad]
  const risk = riskText(s, startClock, worst)
  if (bad === 0) return `Already at ${s.factor === 1 ? 'the claimed crowd' : `${factorText(s.factor)} the claim`} there is ${risk}.`
  const last = steps[bad - 1].factor
  const upTo = `${fine(bad)} ${last === 1 ? 'at the claimed crowd' : `up to about ${factorText(last)} the claim`}`
  return `${upTo}; from ${factorText(s.factor)}, ${risk}.`
}

/** One line for the annexure, under capacity. `worst`: the verdict's place, as in `ladderSummary`. */
export function ladderLine(steps: LadderStep[], startClock: string | undefined, language: string, worst?: string): string {
  const hi = language === 'hi'
  const s = steps.find((x) => x.crushRuns > 0)
  if (!s) {
    const top = factorText(steps[steps.length - 1].factor)
    return hi ? `दावे से ${top} तक भीड़: किसी रन में दबने का जोखिम नहीं।` : `Up to ${top} the claim: no run reached crush risk.`
  }
  const time = s.firstCrushAtMin === undefined ? '' : clockAt(startClock, s.firstCrushAtMin)
  if (hi) {
    const who = s.factor === 1 ? 'दावे की भीड़ पर' : `दावे से ${factorText(s.factor)} भीड़ पर`
    const place = worst ?? s.where
    const near = place ? `${place.replace(/^the /, '')} के पास ` : ''
    const starts = worst && s.where && s.where !== worst ? ` (शुरुआत ${s.where.replace(/^the /, '')} के पास)` : ''
    return `${who}: ${s.runs} में से ${s.crushRuns} रन में ${near}${time ? `${time} से ` : ''}दबने का जोखिम${starts}।`
  }
  const who = s.factor === 1 ? 'At the claimed crowd' : `At ${factorText(s.factor)} the claim`
  const place = worst ? `, worst near ${worst}${s.where && s.where !== worst ? ` (it starts near ${s.where})` : ''}` : s.where ? ` near ${s.where}` : ''
  return `${who}: crush risk in ${s.crushRuns} of ${s.runs} runs${time ? ` from ${time}` : ''}${place}.`
}
