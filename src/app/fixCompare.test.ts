import { describe, expect, it } from 'vitest'
import type { Metrics } from '../shared/types'
import { metricChanges, passesSaferRule, scoreChange, verdict } from './fixCompare'

const base: Metrics = {
  peakDensity: 6,
  peakDensityAt: { x: 0, y: 0 },
  peakDensityAtSec: 600,
  minutesAboveDanger: 20,
  maxJamLengthM: 300,
  avgCarDelayMin: 4,
  timeToClearMin: 60,
}

describe('verdict', () => {
  it('passes the rule when peak crowding falls by 10% or more and clearing is not much slower', () => {
    expect(verdict(base, { ...base, peakDensity: 5.4, minutesAboveDanger: 0 }).kind).toBe('safer')
    expect(verdict(base, { ...base, peakDensity: 5.4 }).kind).toBe('better')
  })

  it('passes the rule when time at crush risk falls by 10% or more', () => {
    expect(verdict(base, { ...base, minutesAboveDanger: 0.5 }).kind).toBe('safer')
    expect(verdict(base, { ...base, minutesAboveDanger: 17 }).kind).toBe('better')
  })

  it('says "Better, still not safe", never "Safer", while a minute or more at crush risk remains (C16)', () => {
    // Like Pushkar's holding pen: the score falls a lot, but 40 minutes at crush risk and a packed peak remain.
    const v = verdict({ ...base, minutesAboveDanger: 99, peakDensity: 8 }, { ...base, minutesAboveDanger: 40, peakDensity: 8 })
    expect(v.kind).toBe('better')
    expect(v.text).toMatch(/^Better, still not safe/)
    expect(v.text).toContain('40 min at crush risk remain')
    expect(v.text).not.toMatch(/^Safer/)
    expect(passesSaferRule(v)).toBe(true)
    expect(passesSaferRule(verdict(base, base))).toBe(false)
  })

  it('is only a small gain when the score falls but neither number falls by 10%', () => {
    const v = verdict(base, { ...base, minutesAboveDanger: 19.5 })
    expect(v.kind).toBe('small')
    expect(v.text).toMatch(/small/i)
  })

  it('is not safer when clearing takes more than 10% longer, even if crowding falls', () => {
    const v = verdict(base, { ...base, peakDensity: 4, timeToClearMin: 70 })
    expect(v.kind).not.toBe('safer')
    expect(v.text).toMatch(/longer to clear/i)
  })

  it('is worse when the full run scores no better', () => {
    expect(verdict(base, { ...base, maxJamLengthM: 900 }).kind).toBe('worse')
    expect(verdict(base, base).kind).toBe('worse')
  })

  it('does not count the time a stagger fix adds on purpose as slower (A19)', () => {
    const after = { ...base, minutesAboveDanger: 0, peakDensity: 3, timeToClearMin: base.timeToClearMin + 90 }
    expect(verdict(base, after).kind).toBe('small')
    expect(verdict(base, after, undefined, 90).kind).toBe('safer')
  })

  it('takes its thresholds from the rule', () => {
    const after = { ...base, peakDensity: 5.7 } // 5% lower
    expect(verdict(base, after).kind).toBe('small')
    expect(verdict(base, after, { minDrop: 0.05, maxClearRise: 0.1 }).kind).toBe('better')
  })

  it('names the crush spot when peak crowding is stuck at the most that fits', () => {
    const v = verdict({ ...base, peakDensity: 8 }, { ...base, peakDensity: 8, minutesAboveDanger: 19.5 })
    expect(v.text).toMatch(/still packed/i)
  })
})

describe('metricChanges', () => {
  it('writes each change in plain words with its direction', () => {
    const lines = metricChanges(base, {
      ...base,
      peakDensity: 2.8,
      minutesAboveDanger: 0,
      maxJamLengthM: 420,
    })
    const peak = lines.find((l) => l.label === 'Peak crowding')!
    expect(peak.text).toBe('6.0 to 2.8 people/m²')
    expect(peak.direction).toBe('better')
    expect(lines.find((l) => l.label === 'Time at crush risk')!.direction).toBe('better')
    expect(lines.find((l) => l.label === 'Longest car queue')!.direction).toBe('worse')
    expect(lines.find((l) => l.label === 'Time to clear')!.direction).toBe('same')
  })

  it('calls tiny differences the same', () => {
    const lines = metricChanges(base, { ...base, minutesAboveDanger: 20.2 })
    expect(lines.find((l) => l.label === 'Time at crush risk')!.direction).toBe('same')
  })
})

describe('scoreChange', () => {
  it('gives the percent change, negative when safer', () => {
    expect(scoreChange(10000, 9600)).toBe('4% lower')
    expect(scoreChange(10000, 9990)).toBe('under 1% lower')
    expect(scoreChange(0, 0)).toBe('no change')
  })
})
