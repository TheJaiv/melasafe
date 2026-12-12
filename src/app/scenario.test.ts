import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import type { Metrics } from '../shared/types'
import { mockSimulate } from '../sim/mock'
import { clockAt, densityBand, isMockMetrics, normalizeScenario, PRESETS } from './scenario'

describe('PRESETS', () => {
  it('has Steady arrivals, Sudden rush and Everyone leaves with the right modes', () => {
    expect(PRESETS.map((p) => [p.label, p.scenario.mode])).toEqual([
      ['Steady arrivals', 'normal'],
      ['Sudden rush', 'rush'],
      ['Everyone leaves', 'exit-all'],
    ])
  })

  it('presets are already valid scenarios', () => {
    for (const p of PRESETS) expect(normalizeScenario(p.scenario)).toEqual(p.scenario)
  })
})

describe('normalizeScenario', () => {
  it('turns blanks and negatives into zero and rounds counts', () => {
    const s = normalizeScenario({ ...exampleEveningRush, walkers: -5, cars: Number.NaN, twoWheelers: 10.6 })
    expect([s.walkers, s.cars, s.twoWheelers]).toEqual([0, 0, 11])
  })

  it('keeps arrival end after start and the run at least as long as arrivals', () => {
    const s = normalizeScenario({ ...exampleEveningRush, arrivalStartMin: 50, arrivalEndMin: 20, durationMin: 10 })
    expect(s.arrivalEndMin).toBe(50)
    expect(s.durationMin).toBeGreaterThanOrEqual(50)
  })

  it('needs at least 1 person per car and caps silly values', () => {
    const s = normalizeScenario({ ...exampleEveningRush, peoplePerCar: 0, walkers: 10_000_000, durationMin: 100_000 })
    expect(s.peoplePerCar).toBe(1)
    expect(s.walkers).toBeLessThanOrEqual(200_000)
    expect(s.durationMin).toBeLessThanOrEqual(24 * 60)
  })
})

describe('isMockMetrics', () => {
  const m: Metrics = {
    peakDensity: 6,
    peakDensityAt: { x: 0, y: 0 },
    peakDensityAtSec: 2400,
    minutesAboveDanger: 12,
    maxJamLengthM: 400,
    avgCarDelayMin: 9,
    timeToClearMin: 75,
  }
  it('spots the numbers mockSimulate returns', () => {
    expect(isMockMetrics(m)).toBe(true)
    expect(isMockMetrics(mockSimulate(exampleTemple, exampleEveningRush).metrics)).toBe(true)
  })
  it('does not call a real run mock because two numbers match', () => {
    expect(isMockMetrics({ ...m, peakDensity: 5.9 })).toBe(false)
    expect(isMockMetrics({ ...m, minutesAboveDanger: 0, timeToClearMin: 40 })).toBe(false)
  })
})

describe('densityBand', () => {
  it('uses the shared bands 3, 5 and 7', () => {
    expect(densityBand(2.9).key).toBe('green')
    expect(densityBand(3).key).toBe('amber')
    expect(densityBand(5).key).toBe('red')
    expect(densityBand(7).key).toBe('darkred')
  })
})

describe('clockAt', () => {
  it('adds minutes to the start time and writes it the Indian way', () => {
    expect(clockAt('19:00', 40)).toBe('7:40 PM')
    expect(clockAt('11:30', 45)).toBe('12:15 PM')
    expect(clockAt('23:50', 20)).toBe('12:10 AM')
    expect(clockAt('00:05', 0)).toBe('12:05 AM')
  })

  it('starts at 6 PM when no start time is set or it is broken', () => {
    expect(clockAt(undefined, 0)).toBe('6:00 PM')
    expect(clockAt('7pm', 90)).toBe('7:30 PM')
  })

  it('rounds to the minute', () => {
    expect(clockAt('18:00', 12.6)).toBe('6:13 PM')
  })
})

describe('startClock in normalizeScenario', () => {
  it('keeps a good HH:MM and drops a broken one', () => {
    expect(normalizeScenario({ ...PRESETS[0].scenario, startClock: '9:05' }).startClock).toBe('09:05')
    expect(normalizeScenario({ ...PRESETS[0].scenario, startClock: '25:00' }).startClock).toBeUndefined()
  })
})
