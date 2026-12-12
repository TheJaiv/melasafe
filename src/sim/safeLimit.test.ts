import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple, kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import { runSimulation } from './engine'
import { expectedPeople, safeLimit, scaleScenario } from './safeLimit'

const FAST = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true }
const minutesAbove = (scenario: Parameters<typeof scaleScenario>[0]) => runSimulation(exampleTemple, scenario, FAST).metrics.minutesAboveDanger

describe('expectedPeople', () => {
  it('counts walkers, people in cars and people on two-wheelers', () => {
    expect(expectedPeople(exampleEveningRush)).toBe(2500 + 300 * 3 + 400 * 2)
  })
  it('does not count people in vehicles that come to pick people up', () => {
    expect(expectedPeople({ ...exampleEveningRush, mode: 'exit-all' })).toBe(2500)
  })
})

describe('safeLimit', () => {
  const crush = { ...exampleEveningRush, walkers: 6000 }
  it('finds a limit below a crushing crowd, safe at the limit and unsafe above it', () => {
    expect(minutesAbove(crush)).toBeGreaterThan(0)
    const { people, runs } = safeLimit(exampleTemple, crush)
    expect(runs).toBeLessThanOrEqual(7)
    expect(people).toBeGreaterThan(0)
    expect(people).toBeLessThan(expectedPeople(crush))
    const f = people / expectedPeople(crush)
    expect(minutesAbove(scaleScenario(crush, f))).toBe(0)
    expect(minutesAbove(scaleScenario(crush, f * 1.3))).toBeGreaterThan(0)
  }, 120_000)

  it('gives the same number twice', () => {
    expect(safeLimit(exampleTemple, crush)).toEqual(safeLimit(exampleTemple, crush))
  }, 120_000)

  it('returns 0 after one run when even a tiny crowd is unsafe', () => {
    // A 12 x 12 m yard with no way to spread out: 8,000 walkers is 400 people at f = 0.05, over 2 per m^2 even before they bunch up at the target.
    const yard = {
      version: 1 as const,
      name: 'yard',
      origin: { lat: 0, lng: 0 },
      walkArea: { min: { x: 0, y: 0 }, max: { x: 12, y: 12 } },
      elements: [
        { id: 's', kind: 'spawn' as const, points: [{ x: 1, y: 6 }] },
        { id: 't', kind: 'target' as const, points: [{ x: 10, y: 5 }, { x: 11.5, y: 5 }, { x: 11.5, y: 7 }, { x: 10, y: 7 }] },
      ],
      roads: { nodes: [], segments: [] },
    }
    const jam = { ...exampleEveningRush, cars: 0, twoWheelers: 0, walkers: 20_000 }
    const { people, runs } = safeLimit(yard, jam)
    expect(people).toBe(0)
    expect(runs).toBe(1)
  }, 60_000)

  it('limits the Pushkar demo below its 5,000 expected people', () => {
    const { people, runs } = safeLimit(pushkarTemple, kartikPurnimaMorning)
    expect(runs).toBeLessThanOrEqual(7)
    expect(people).toBeGreaterThan(0)
    expect(people).toBeLessThan(expectedPeople(kartikPurnimaMorning))
  }, 300_000)
})
