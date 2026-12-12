import { describe, expect, it } from 'vitest'
import type { Scenario } from '../shared/types'
import { kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import { shantiVihar, newYearEvening } from '../shared/society'
import type { Metrics, RunRange } from '../shared/types'
import {
  arrivalArithmetic,
  areaArithmetic,
  assumptions,
  crushArithmetic,
  gateArithmetic,
  parkingArithmetic,
  peakText,
  peopleArithmetic,
  queueArithmetic,
  rangeText,
} from './numbersText'

const metrics: Metrics = {
  peakDensity: 8,
  peakDensityAt: { x: 0, y: 0 },
  peakDensityAtSec: 3226,
  minutesAboveDanger: 98.7,
  maxJamLengthM: 1027,
  avgCarDelayMin: 9.8,
  timeToClearMin: 150,
}

describe('how we got this', () => {
  it('never shows 8.0 at the model ceiling', () => {
    expect(peakText(8)).toBe('8 or more (model limit)')
    expect(peakText(7.97)).toBe('8 or more (model limit)')
    expect(peakText(5.43)).toBe('5.4')
  })

  it('adds up the people', () => {
    expect(peopleArithmetic(kartikPurnimaMorning)).toBe(
      '5,000 on foot + 300 cars × 3 people + 400 two-wheelers × 2 people = 6,700 people',
    )
  })

  it('gives arrivals a minute, with the rush', () => {
    // Rush: 60% of the 5,000 in the middle fifth of 120 minutes = 3,000 in 24 min = 125 a minute.
    expect(arrivalArithmetic(kartikPurnimaMorning)).toBe(
      'Arrivals on foot: 60% of 5,000 come in the busiest 24 minutes of the 120-minute window = 125 a minute.',
    )
    expect(arrivalArithmetic({ ...kartikPurnimaMorning, mode: 'normal' })).toBe(
      'Arrivals on foot: 5,000 spread over 120 minutes = 42 a minute.',
    )
    expect(arrivalArithmetic({ ...kartikPurnimaMorning, mode: 'exit-all' })).toBeNull()
  })

  it('multiplies each gate by the Green Guide flow', () => {
    const lines = gateArithmetic(pushkarTemple)
    expect(lines).toContain('Main steps (north): 4 m × 82 people per minute per metre = 328 a minute.')
  })

  it('compares arrivals with the darshan rate', () => {
    expect(queueArithmetic(pushkarTemple, kartikPurnimaMorning)).toEqual([
      'Sanctum (darshan) lets in 40 a minute (an assumption). At the busiest, 125 a minute arrive on foot, so its queue grows by at least 85 a minute.',
    ])
    expect(queueArithmetic(pushkarTemple, { ...kartikPurnimaMorning, mode: 'exit-all' })).toEqual([])
  })

  it('works out what each target area holds', () => {
    // Sanctum: 14 × 6 m = 84 m².
    expect(areaArithmetic(pushkarTemple)[0]).toBe(
      'Sanctum (darshan): 84 m² × 2 people per m² (comfortable) = 168. At 5 per m² (crush risk) = 420.',
    )
  })

  it('says what crush risk means and what this run found', () => {
    expect(crushArithmetic(metrics)).toBe(
      'Crush risk means 5 or more people per m² in one spot (Fruin; Still). In this run some spot was there for 99 minutes; the worst was 8 or more (model limit) people per m².',
    )
  })

  it('shows the range, or says it is one run', () => {
    const r: RunRange = {
      runs: 8,
      crushRuns: 6,
      minutesAboveDanger: { min: 40, max: 58 },
      maxJamLengthM: { min: 300, max: 610 },
      timeToClearMin: { min: 120, max: 150 },
      peakAtCap: true,
    }
    expect(rangeText(r)).toBe(
      'Across 8 runs (4 seeds, and the crowd 20% smaller and larger): crush risk in 6 of 8; 40 to 58 minutes at crush risk; longest car queue 300 to 610 m; clear in 120 to 150 minutes.',
    )
    expect(rangeText(undefined)).toMatch(/^One run only/)
  })

  it('shows how many vehicles want a space', () => {
    // Drop-off share 10%: 120 cars × 90% = 108, plus 80 two-wheelers × 0.3 = 24 car spaces: 132 wanted, 70 drawn (30 + 40).
    const lines = parkingArithmetic(newYearEvening, shantiVihar)
    expect(lines[0]).toBe(
      'Vehicles that want a space: 120 cars × 90% that stay (10% drop people off and leave) = 108, plus 80 two-wheelers at 0.3 of a car space = 24. About 132 car spaces.',
    )
    expect(lines[1]).toBe('Spaces drawn: 70 (Parking A 30, Parking B 40).')
  })

  it('lists where people come from with their shares (A35), and switching gates only when it is on (A36)', () => {
    const labels = (s: Scenario) => assumptions(pushkarTemple, s).map((a) => a.label)
    const from = assumptions(pushkarTemple, kartikPurnimaMorning).find((a) => a.label === 'Where people on foot come from')!
    expect(from.value).toMatch(/33%.*33%.*33%/)
    expect(labels(kartikPurnimaMorning)).not.toContain('Choosing a gate')
    expect(labels({ ...kartikPurnimaMorning, spreadToFreeGates: true })).toContain('Choosing a gate')
    expect(labels({ ...kartikPurnimaMorning, spreadToFreeGates: true, mode: 'exit-all' })).not.toContain('Choosing a gate')
  })

  it('lists the assumptions, with the darshan rate', () => {
    const a = assumptions(pushkarTemple, kartikPurnimaMorning)
    expect(a.map((x) => x.label)).toEqual(['Crowd size', 'Arrival window', 'Cars that drop people off and leave', 'Where people on foot come from', 'Sanctum (darshan): let in'])
    expect(a[2].value).toBe('60% (default)')
    expect(a[4].value).toBe('40 a minute')
  })
})
