import { describe, expect, it } from 'vitest'
import type { Layout, LayoutElement, Scenario } from '../shared/types'
import { runSimulation } from './engine'

// A37: a hall that holds 100, behind one 3 m gate, with a yard between the gate and the hall. 300 people come.
const hall = (id: string, x0: number, x1: number, capacity?: number, label = 'The hall'): LayoutElement => ({
  id,
  kind: 'target',
  label,
  points: [{ x: x0, y: 28 }, { x: x1, y: 28 }, { x: x1, y: 38 }, { x: x0, y: 38 }],
  ...(capacity !== undefined && { capacity }),
})
const venue = (targets: LayoutElement[], gates = true): Layout => ({
  version: 1,
  name: 'A hall behind a gate',
  origin: { lat: 0, lng: 0 },
  walkArea: { min: { x: 0, y: 0 }, max: { x: 60, y: 40 } },
  elements: [
    ...(gates
      ? ([
          { id: 'front', kind: 'wall', points: [{ x: 0, y: 20 }, { x: 60, y: 20 }] },
          { id: 'gate', kind: 'gate', role: 'both', width: 3, points: [{ x: 28.5, y: 20 }, { x: 31.5, y: 20 }] },
        ] as LayoutElement[])
      : []),
    ...targets,
    { id: 'road', kind: 'spawn', points: [{ x: 30, y: 4 }] },
  ],
  roads: { nodes: [], segments: [] },
})
const day: Scenario = {
  name: 'Too many for the hall',
  mode: 'normal',
  walkers: 300,
  cars: 0,
  twoWheelers: 0,
  peoplePerCar: 1,
  arrivalStartMin: 0,
  arrivalEndMin: 5,
  durationMin: 20,
  seed: 3,
  startClock: '14:00',
}
const options = { cellSize: 1, dtSec: 0.5, frameEverySec: 10, fast: false }
const ys = (people: Float32Array) => Array.from(people).filter((_, i) => i % 2 === 1)

describe('a target with a capacity (A37)', () => {
  it('lets in exactly its capacity; everyone else stays outside the gate and keeps coming', () => {
    const result = runSimulation(venue([hall('a', 20, 40, 100)]), day, options)
    const last = ys(result.frames[result.frames.length - 1].people)
    expect(last.length).toBe(300) // nobody leaves and nobody is lost
    expect(last.filter((y) => y >= 28).length).toBe(100) // in the hall
    expect(last.filter((y) => y < 20).length).toBe(200) // outside the gate, not in the yard
    for (const f of result.frames) expect(ys(f.people).filter((y) => y >= 21).length).toBeLessThanOrEqual(100)
    expect(result.full).toHaveLength(1)
    expect(result.full![0]).toMatchObject({ label: 'The hall', capacity: 100, outside: 200 })
    expect(result.full![0].atMin).toBeGreaterThan(1)
    expect(result.warnings?.join(' ')).toMatch(/^The hall was full \(100 people\) at 2:0\d PM\. 200 people were still outside at the end\.$/)
  }, 30_000)

  it('without a gate, people stop at its edge', () => {
    const result = runSimulation(venue([hall('a', 20, 40, 100)], false), day, options)
    const last = result.frames[result.frames.length - 1].people
    let inside = 0
    for (let i = 0; i < last.length; i += 2) if (last[i] >= 20 && last[i] < 40 && last[i + 1] >= 28 && last[i + 1] < 38) inside++
    expect(inside).toBe(100)
    expect(last.length / 2).toBe(300)
  }, 30_000)

  it('touching parts with one name are one place, however the capacity is written on them', () => {
    for (const parts of [
      [hall('a', 20, 30, 100), hall('b', 30, 40)],
      [hall('a', 20, 30, 100), hall('b', 30, 40, 100)],
    ]) {
      const result = runSimulation(venue(parts), day, options)
      expect(ys(result.frames[result.frames.length - 1].people).filter((y) => y >= 28).length).toBe(100)
      expect(result.full).toHaveLength(1)
    }
  }, 30_000)

  it('a gate that also leads to a place with room stays open', () => {
    const result = runSimulation(venue([hall('a', 2, 12, 40, 'Hall A'), hall('b', 45, 58, undefined, 'Hall B')]), day, options)
    const last = ys(result.frames[result.frames.length - 1].people)
    expect(result.full?.map((f) => f.label)).toEqual(['Hall A'])
    expect(last.filter((y) => y < 20).length).toBeLessThan(200)
  }, 30_000)

  it('not full: nothing is said, and people stay in', () => {
    const result = runSimulation(venue([hall('a', 20, 40, 5000)]), day, options)
    expect(result.full).toBeUndefined()
    expect(result.warnings).toBeUndefined()
    expect(ys(result.frames[result.frames.length - 1].people).filter((y) => y >= 28).length).toBe(300)
  }, 30_000)
})
