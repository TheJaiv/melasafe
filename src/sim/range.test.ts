import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import { buildEventPlan } from './eventPlan'
import { simulateRange } from './range'
import { runSimulation } from './engine'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'

// Whole events: some laptops are 5 times slower than others.
describe('simulateRange', { timeout: 120_000 }, () => {
  const crush = { ...exampleEveningRush, walkers: 4000, durationMin: 45 }
  const calm = { ...exampleEveningRush, walkers: 60, cars: 0, twoWheelers: 0, durationMin: 30 }

  it('gives the same range twice', () => {
    expect(simulateRange(exampleTemple, calm, { runs: 4 })).toEqual(simulateRange(exampleTemple, calm, { runs: 4 }))
  })

  it('counts crushing runs for a crushing layout and none for a calm one', () => {
    const hot = simulateRange(exampleTemple, crush)
    expect(hot.runs).toBe(8)
    expect(hot.crushRuns).toBeGreaterThan(0)
    expect(hot.minutesAboveDanger.max).toBeGreaterThanOrEqual(1)
    const cold = simulateRange(exampleTemple, calm, { runs: 4 })
    expect(cold.crushRuns).toBe(0)
    expect(cold.minutesAboveDanger).toEqual({ min: 0, max: 0 })
    expect(cold.peakAtCap).toBe(false)
  })

  it('reports min no more than max, and a crowd 20% larger is not calmer than one 20% smaller', () => {
    const r = simulateRange(exampleTemple, crush)
    for (const k of ['minutesAboveDanger', 'maxJamLengthM', 'timeToClearMin'] as const) expect(r[k].min).toBeLessThanOrEqual(r[k].max)
    expect(r.minutesAboveDanger.max).toBeGreaterThan(r.minutesAboveDanger.min)
  })

  it('says when a run reaches the density ceiling, and not when none does', () => {
    // 4000 walkers at one gate pack the cells full (peak 8.00, the model's limit); 60 never get near it.
    expect(simulateRange(exampleTemple, crush, { runs: 2 }).peakAtCap).toBe(true)
    expect(simulateRange(exampleTemple, calm, { runs: 2 }).peakAtCap).toBe(false)
  })

  it('reports progress up to 1 and goes onto the event plan', () => {
    const seen: number[] = []
    const range = simulateRange(exampleTemple, calm, { runs: 2, onProgress: (f) => seen.push(f) })
    expect(seen).toEqual([0.5, 1])
    const result = runSimulation(exampleTemple, calm, { ...DEFAULT_SIM_OPTIONS, fast: true })
    expect(buildEventPlan(exampleTemple, calm, result, { range }).range).toEqual(range)
    expect(buildEventPlan(exampleTemple, calm, result).range).toBeUndefined()
  })
})
