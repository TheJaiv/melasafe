import { describe, expect, it } from 'vitest'
import { exampleEveningRush } from '../shared/examples'
import type { Metrics } from '../shared/types'
import { densityBand, isMockMetrics, normalizeScenario, PRESETS } from './scenario'

describe('PRESETS', () => {
  it('has Normal day, Sudden rush and Everyone leaves with the right modes', () => {
    expect(PRESETS.map((p) => [p.label, p.scenario.mode])).toEqual([
      ['Normal day', 'normal'],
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
    peakDensityAtSec: 0,
    minutesAboveDanger: 0,
    maxJamLengthM: 400,
    avgCarDelayMin: 0,
    timeToClearMin: 0,
  }
  it('spots the mock signature from the task', () => {
    expect(isMockMetrics(m)).toBe(true)
    expect(isMockMetrics({ ...m, peakDensity: 5.9 })).toBe(false)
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
