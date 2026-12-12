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

/** The line above the table: up to where the venue is fine, and where and when it first is not. */
export function ladderSummary(steps: LadderStep[], startClock: string | undefined): string {
  if (steps.length === 0) return ''
  const bad = steps.findIndex((s) => s.crushRuns > 0)
  if (bad < 0) return `Fine even at ${factorText(steps[steps.length - 1].factor)} the claim, the most tried: no run had a full minute at crush risk.`
  const s = steps[bad]
  const near = s.where ? ` near ${s.where}` : ''
  const from = s.firstCrushAtMin === undefined ? '' : ` from ${clockAt(startClock, s.firstCrushAtMin)}`
  const risk = `crush risk${near}${from}`
  if (bad === 0) return `Already at ${s.factor === 1 ? 'the claimed crowd' : `${factorText(s.factor)} the claim`} there is ${risk}.`
  const last = steps[bad - 1].factor
  const upTo = last === 1 ? 'Fine at the claimed crowd' : `Fine up to about ${factorText(last)} the claim`
  return `${upTo}; from ${factorText(s.factor)}, ${risk}.`
}

/** One line for the annexure, under capacity. */
export function ladderLine(steps: LadderStep[], startClock: string | undefined, language: string): string {
  const hi = language === 'hi'
  const s = steps.find((x) => x.crushRuns > 0)
  if (!s) {
    const top = factorText(steps[steps.length - 1].factor)
    return hi ? `दावे से ${top} तक भीड़: किसी रन में दबने का जोखिम नहीं।` : `Up to ${top} the claim: no run reached crush risk.`
  }
  const time = s.firstCrushAtMin === undefined ? '' : clockAt(startClock, s.firstCrushAtMin)
  if (hi) {
    const who = s.factor === 1 ? 'दावे की भीड़ पर' : `दावे से ${factorText(s.factor)} भीड़ पर`
    const near = s.where ? `${s.where.replace(/^the /, '')} के पास ` : ''
    return `${who}: ${s.runs} में से ${s.crushRuns} रन में ${near}${time ? `${time} से ` : ''}दबने का जोखिम।`
  }
  const who = s.factor === 1 ? 'At the claimed crowd' : `At ${factorText(s.factor)} the claim`
  return `${who}: crush risk in ${s.crushRuns} of ${s.runs} runs${time ? ` from ${time}` : ''}${s.where ? ` near ${s.where}` : ''}.`
}
