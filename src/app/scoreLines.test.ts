import { describe, expect, it } from 'vitest'
import type { Metrics } from '../shared/types'
import { BAND_LEGEND, scoreLines } from './scoreLines'

const m: Metrics = {
  peakDensity: 6.04,
  peakDensityAt: { x: 0, y: -20 },
  peakDensityAtSec: 2400,
  minutesAboveDanger: 12,
  maxJamLengthM: 400,
  avgCarDelayMin: 9.25,
  timeToClearMin: 75,
}

describe('scoreLines', () => {
  it('shows every metric of the run, rounded for people', () => {
    const lines = scoreLines(m, 'rush')
    expect(lines.map((l) => [l.label, l.value])).toEqual([
      ['Peak crowding', '6.0 people/m²'],
      ['Time at crush risk', '12 min'],
      ['Longest car queue', '400 m'],
      ['Average car delay', '9.3 min'],
      ['Time to clear', '75 min'],
    ])
  })

  it('never shows 8.0 at the model ceiling (B19)', () => {
    expect(scoreLines({ ...m, peakDensity: 8 }, 'rush')[0].value).toBe('8 or more (model limit) people/m²')
  })

  it('gives the peak its band colour and says at what time of day it happened (B39)', () => {
    const peak = scoreLines(m, 'rush', '05:00')[0] // 2,400 s in
    expect(peak.band?.key).toBe('red')
    expect(peak.meaning).toMatch(/Worst at 5:40 AM\.$/)
  })

  it('says plainly when nothing reached crush risk', () => {
    expect(scoreLines({ ...m, minutesAboveDanger: 0 }, 'rush')[1].meaning).toMatch(/no spot/i)
  })

  it('explains the car queue in cars and time to clear by mode', () => {
    expect(scoreLines(m, 'rush')[2].meaning).toMatch(/about 67 cars/)
    expect(scoreLines(m, 'exit-all')[4].meaning).toMatch(/left/)
    expect(scoreLines(m, 'rush')[4].meaning).toMatch(/reached/)
  })
})

describe('BAND_LEGEND', () => {
  it('lists the four bands from comfortable to very dangerous', () => {
    expect(BAND_LEGEND.map((b) => b.range)).toEqual(['under 3', '3 to 5', '5 to 7', '7 or more'])
  })
})
