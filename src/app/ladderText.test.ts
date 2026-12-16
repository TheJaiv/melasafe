import { describe, expect, it } from 'vitest'
import type { LadderStep } from '../shared/types'
import { ladderLine, ladderSummary, minutesText, rungOf } from './ladderText'

const rung = (factor: number, crushRuns: number): LadderStep => ({
  factor,
  people: 1000 * factor,
  runs: 4,
  crushRuns,
  minutesAboveDanger: { min: crushRuns ? 3 : 0, max: crushRuns ? 9 : 0 },
  ...(crushRuns ? { firstCrushAtMin: 40, where: 'the sanctum' } : {}),
})

describe('"If more come" wording', () => {
  it('says up to where it is fine, then where and when it is not', () => {
    const steps = [rung(1, 0), rung(1.5, 0), rung(2, 3), rung(3, 4)]
    expect(ladderSummary(steps, '18:00')).toBe('Fine up to about 1.5× the claim; from 2×, crush risk near the sanctum from 6:40 PM.')
    expect(ladderLine(steps, '18:00', 'en')).toBe('At 2× the claim: crush risk in 3 of 4 runs from 6:40 PM near the sanctum.')
    expect(ladderLine(steps, '18:00', 'hi')).toBe('दावे से 2× भीड़ पर: 4 में से 3 रन में sanctum के पास 6:40 PM से दबने का जोखिम।')
  })

  it('says "at the claimed crowd" when only the claim is fine', () => {
    expect(ladderSummary([rung(1, 0), rung(1.5, 2)], '18:00')).toBe(
      'Fine at the claimed crowd; from 1.5×, crush risk near the sanctum from 6:40 PM.',
    )
  })

  it('does not call a venue fine when the claim itself crushes', () => {
    const steps = [rung(1, 4), rung(2, 4)]
    expect(ladderSummary(steps, '18:00')).toBe('Already at the claimed crowd there is crush risk near the sanctum from 6:40 PM.')
    expect(ladderLine(steps, '18:00', 'en')).toMatch(/^At the claimed crowd: crush risk in 4 of 4 runs/)
  })

  it('says how far it tried when nothing crushes', () => {
    const steps = [rung(1, 0), rung(3, 0)]
    expect(ladderSummary(steps, '18:00')).toBe('Fine even at 3× the claim, the most tried: no run had a full minute at crush risk.')
    expect(ladderLine(steps, '18:00', 'en')).toBe('Up to 3× the claim: no run reached crush risk.')
  })

  it("names the verdict's worst spot, and where the crush starts when that differs (A33)", () => {
    const steps = [{ ...rung(1, 4), where: 'the platform 2' }, rung(2, 4)]
    const worst = 'the south exit stairs'
    expect(ladderSummary(steps, '10:15', worst)).toBe(
      'Already at the claimed crowd there is crush risk from 10:55 AM, worst near the south exit stairs; it starts near the platform 2.',
    )
    expect(ladderLine(steps, '10:15', 'en', worst)).toBe(
      'At the claimed crowd: crush risk in 4 of 4 runs from 10:55 AM, worst near the south exit stairs (it starts near the platform 2).',
    )
    expect(ladderLine(steps, '10:15', 'hi', worst)).toBe(
      'दावे की भीड़ पर: 4 में से 4 रन में south exit stairs के पास 10:55 AM से दबने का जोखिम (शुरुआत platform 2 के पास)।',
    )
    // Same place: said once.
    expect(ladderSummary([rung(1, 4)], '18:00', 'the sanctum')).toBe('Already at the claimed crowd there is crush risk from 6:40 PM, worst near the sanctum.')
  })

  it('marks a crowd above the safe number, even when no run of it crushed (B48)', () => {
    const safe = { low: 1100, top: 1200, text: '1,100 to 1,200', tight: false }
    expect(ladderSummary([rung(1, 0), rung(1.5, 0), rung(2, 3)], '18:00', undefined, safe)).toBe(
      'Fine at the claimed crowd; 1.5× is over the safe number (about 1,100 to 1,200); from 2×, crush risk near the sanctum from 6:40 PM.',
    )
    expect(ladderSummary([rung(1, 0), rung(1.5, 0)], '18:00', undefined, { low: 900, top: 900, text: '900', tight: false })).toBe(
      'The claimed crowd is over the safe number (about 900); no run had a full minute at crush risk.',
    )
    expect(ladderSummary([rung(1, 0), rung(1.5, 2)], '18:00', undefined, safe)).toMatch(/^Fine at the claimed crowd; from 1\.5×, crush risk/)
  })

  it('does not say "Fine" for a crowd the result calls Tight, or one inside the range of the safe number (B48)', () => {
    const steps = [rung(1, 0), rung(1.5, 0), rung(2, 3)]
    const safe = { low: 1400, top: 1600, text: '1,400 to 1,600', tight: false }
    expect(steps.map((s) => rungOf(s, safe))).toEqual(['fine', 'tight', 'crush'])
    expect(steps.map((s) => rungOf(s, { ...safe, tight: true }))).toEqual(['tight', 'tight', 'crush'])
    expect(ladderSummary(steps, '18:00', undefined, { ...safe, tight: true })).toBe('No crush risk up to about 1.5× the claim; from 2×, crush risk near the sanctum from 6:40 PM.')
    expect(ladderSummary([rung(1, 0), rung(3, 0)], '18:00', undefined, { low: Infinity, top: Infinity, text: '', tight: true })).toMatch(/^No crush risk even at 3×/)
  })

  it('writes the spread of minutes', () => {
    expect(minutesText({ min: 0, max: 0 })).toBe('0')
    expect(minutesText({ min: 0, max: 0.4 })).toBe('0 to under 1')
    expect(minutesText({ min: 12, max: 18 })).toBe('12 to 18')
  })
})
