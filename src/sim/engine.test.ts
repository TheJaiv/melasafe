import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import { DEFAULT_SIM_OPTIONS, DENSITY_DANGER, type Layout } from '../shared/types'
import { runSimulation } from './engine'
import { simulate } from './index'

const coarse = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 60 }
const fast = { ...DEFAULT_SIM_OPTIONS, fast: true }
const withGate = (width: number): Layout => ({
  ...exampleTemple,
  elements: exampleTemple.elements.map((e) => (e.kind === 'gate' ? { ...e, width } : e)),
})

// Long limit: these run whole events, and some laptops are 5 times slower than others.
describe('simulate', { timeout: 60_000 }, () => {
  it('turns the gate red in the example evening rush', () => {
    const { metrics, frames, warnings } = simulate(exampleTemple, exampleEveningRush, coarse)
    expect(frames).toHaveLength(91)
    expect(metrics.peakDensity).toBeGreaterThanOrEqual(DENSITY_DANGER)
    expect(Math.hypot(metrics.peakDensityAt.x, metrics.peakDensityAt.y + 20)).toBeLessThan(10)
    expect(warnings).toBeUndefined()
  })

  it('records matching people and density in every frame', () => {
    const { frames } = simulate(exampleTemple, { ...exampleEveningRush, durationMin: 20 }, coarse)
    expect(frames.map((f) => f.tSec)).toEqual(Array.from({ length: 21 }, (_, i) => i * 60))
    expect(frames.at(-1)!.people.length).toBeGreaterThan(0)
    for (const f of frames) expect(f.people.length).toBe(f.peopleDensity.length * 2)
  })

  it('gives the same result for the same seed', () => {
    const s = { ...exampleEveningRush, durationMin: 30 }
    expect(simulate(exampleTemple, s, coarse)).toEqual(simulate(exampleTemple, s, coarse))
  })

  it('says a wider gate is safer, for several seeds', () => {
    for (const seed of [1, 2]) {
      const s = { ...exampleEveningRush, walkers: 4000, durationMin: 45, seed }
      const narrow = simulate(withGate(4), s, fast).metrics
      const wide = simulate(withGate(8), s, fast).metrics
      expect(wide.minutesAboveDanger).toBeLessThan(narrow.minutesAboveDanger)
    }
  })

  it('records no frames when fast', () => {
    expect(simulate(exampleTemple, { ...exampleEveningRush, durationMin: 10 }, fast).frames).toEqual([])
  })

  it('warns when walls leave no way in', () => {
    const closed: Layout = {
      ...exampleTemple,
      elements: [
        ...exampleTemple.elements.filter((e) => e.kind !== 'gate'),
        { id: 'shut', kind: 'wall', points: [{ x: -2, y: -20 }, { x: 2, y: -20 }] },
      ],
    }
    const { warnings } = simulate(closed, { ...exampleEveningRush, durationMin: 90 }, fast)
    expect(warnings?.join()).toMatch(/2500 people had no way through/)
  })

  it('runs with nobody and with an empty layout', () => {
    const nobody = { ...exampleEveningRush, walkers: 0, durationMin: 5 }
    expect(simulate(exampleTemple, nobody, coarse).metrics.peakDensity).toBe(0)
    expect(simulate({ ...exampleTemple, elements: [] }, nobody, coarse).warnings).toHaveLength(2)
  })

  it('reports progress up to 1', () => {
    const seen: number[] = []
    runSimulation(exampleTemple, { ...exampleEveningRush, durationMin: 10 }, fast, (f) => seen.push(f))
    expect(seen.at(-1)).toBe(1)
    expect(seen.length).toBeGreaterThan(10)
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
  })
})
