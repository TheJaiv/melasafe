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

  it('reports a lot per parking element, and the overflow, in fast runs too', () => {
    const parking = exampleTemple.elements.filter((e) => e.kind === 'parking')
    for (const options of [fast, coarse]) {
      const { lots, overflowCars } = simulate(exampleTemple, { ...exampleEveningRush, durationMin: 30 }, options)
      expect(lots?.map((l) => l.lotId)).toEqual(parking.map((e) => e.id))
      expect(typeof overflowCars).toBe('number')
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
    // The walkers, and the people in as many cars as got to a drop-off.
    expect(Number(warnings?.join().match(/(\d+) people had no way through/)?.[1])).toBeGreaterThanOrEqual(2500)
  })

  it('runs with nobody and with an empty layout', () => {
    const nobody = { ...exampleEveningRush, walkers: 0, cars: 0, twoWheelers: 0, durationMin: 5 }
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

  it('gets people out of cars, and to the target, with no walkers', () => {
    const cars = { ...exampleEveningRush, walkers: 0, twoWheelers: 0, cars: 100, durationMin: 60, arrivalEndMin: 20 }
    const { metrics, frames, warnings } = simulate(exampleTemple, cars, coarse)
    expect(warnings).toBeUndefined()
    expect(Math.max(...frames.map((f) => f.people.length))).toBeGreaterThan(0)
    expect(Math.max(...frames.map((f) => f.cars.length))).toBeGreaterThan(0)
    // 300 people were still coming until the last one reached the target.
    expect(metrics.timeToClearMin).toBeGreaterThan(5)
    expect(metrics.timeToClearMin).toBeLessThan(60)
  })

  it('brings people from a parking lot outside the walk area in at its edge', () => {
    const lot = exampleTemple.elements.filter((e) => e.kind === 'parking').map((e) => ({ ...e, points: e.points.map((p) => ({ x: p.x + 400, y: p.y })) }))
    const farAway: Layout = { ...exampleTemple, elements: [...exampleTemple.elements.filter((e) => e.kind !== 'parking' && e.kind !== 'dropoff'), ...lot] }
    const cars = { ...exampleEveningRush, walkers: 0, twoWheelers: 0, cars: 20, durationMin: 60, arrivalEndMin: 10 }
    const { frames, metrics, warnings } = simulate(farAway, cars, coarse)
    expect(warnings).toBeUndefined()
    const seen = frames.flatMap((f) => Array.from(f.people))
    expect(seen.length).toBeGreaterThan(0)
    expect(metrics.timeToClearMin).toBeGreaterThan(0)
  })

  it('slows cars when a crowd stands on the road', () => {
    // The gate moved onto the road (Temple Road runs along y = -40), so the queue for it fills the road.
    const onRoad: Layout = {
      ...exampleTemple,
      elements: exampleTemple.elements
        .filter((e) => e.kind !== 'stall' && e.kind !== 'parking')
        .map((e) => (['wall', 'gate', 'target'].includes(e.kind) ? { ...e, points: e.points.map((p) => ({ x: p.x, y: p.y - 17 })) } : e)),
    }
    // Nobody gets out of the cars, so the only people on the road are walkers.
    const base = { ...exampleEveningRush, cars: 100, twoWheelers: 0, peoplePerCar: 0, arrivalEndMin: 30, durationMin: 60 }
    const empty = simulate(onRoad, { ...base, walkers: 0 }, fast).metrics
    const crowded = simulate(onRoad, { ...base, walkers: 3000 }, fast).metrics
    expect(crowded.avgCarDelayMin).toBeGreaterThan(2 * empty.avgCarDelayMin)
  })

  it('shows a jam on Temple Road in the example rush', () => {
    const { metrics, frames } = simulate(exampleTemple, exampleEveningRush, coarse)
    expect(metrics.maxJamLengthM).toBeGreaterThan(100)
    expect(metrics.avgCarDelayMin).toBeGreaterThan(0)
    expect(Math.max(...frames.map((f) => Math.max(...Object.values(f.roadLoad))))).toBeGreaterThan(0.8)
  })

  it('waits for cars that are still on their way before a fast run stops', () => {
    const cars = { ...exampleEveningRush, walkers: 0, twoWheelers: 0, cars: 50, peoplePerCar: 3, arrivalEndMin: 30, durationMin: 120 }
    const { metrics } = simulate(exampleTemple, cars, fast)
    // The last car sets off at 30 min, so the last person cannot reach the target before that.
    expect(metrics.timeToClearMin).toBeGreaterThan(30)
  })

  it('gives the same result for the same seed with cars', () => {
    const s = { ...exampleEveningRush, durationMin: 30 }
    expect(simulate(exampleTemple, s, fast)).toEqual(simulate(exampleTemple, s, fast))
  })

  it('warns when no road leads to a stop', () => {
    const noRoads: Layout = { ...exampleTemple, roads: { nodes: [], segments: [] } }
    const { warnings } = simulate(noRoads, { ...exampleEveningRush, durationMin: 30 }, fast)
    expect(warnings?.join()).toMatch(/cars had no road/)
  })
})
