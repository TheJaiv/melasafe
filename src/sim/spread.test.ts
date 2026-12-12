import { describe, expect, it } from 'vitest'
import { DENSITY_DANGER, type Layout, type Scenario } from '../shared/types'
import { runSimulation } from './engine'
import { cellAt, buildGrid } from './grid'
import { planPosts } from './barricades'

// A36: two 3 m gates 30 m apart on one road, everyone coming from the west end. The near gate jams; the far one is free.
const wall = (id: string, x0: number, x1: number) => ({ id, kind: 'wall' as const, points: [{ x: x0, y: 12 }, { x: x1, y: 12 }] })
const road: Layout = {
  version: 1,
  name: 'Two gates on one road',
  origin: { lat: 0, lng: 0 },
  walkArea: { min: { x: 0, y: 0 }, max: { x: 90, y: 40 } },
  elements: [
    wall('front', 0, 90),
    { id: 'near', kind: 'gate', role: 'entry', width: 3, points: [{ x: 33.5, y: 12 }, { x: 36.5, y: 12 }] },
    { id: 'far', kind: 'gate', role: 'entry', width: 3, points: [{ x: 63.5, y: 12 }, { x: 66.5, y: 12 }] },
    { id: 'inside', kind: 'target', points: [{ x: 0, y: 14 }, { x: 90, y: 14 }, { x: 90, y: 40 }, { x: 0, y: 40 }] },
    { id: 'west', kind: 'spawn', points: [{ x: 3, y: 6 }] },
  ],
  roads: { nodes: [], segments: [] },
}
const crowd: Scenario = {
  name: 'From the west',
  mode: 'normal',
  walkers: 2500,
  cars: 0,
  twoWheelers: 0,
  peoplePerCar: 1,
  arrivalStartMin: 0,
  arrivalEndMin: 5,
  durationMin: 15,
  seed: 7,
}
const options = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: false }

/** People seen on each gate's cells over the run's frames, and the most people at crush density at one moment. */
function usedGates(scenario: Scenario) {
  const result = runSimulation(road, scenario, options)
  const grid = buildGrid(road, 1)
  const at = { near: 0, far: 0 }
  let packed = 0
  for (const f of result.frames) {
    packed = Math.max(packed, f.peopleDensity.filter((d) => d >= DENSITY_DANGER).length)
    for (let i = 0; i < f.people.length; i += 2) {
      const c = cellAt(grid, { x: f.people[i], y: f.people[i + 1] })
      if (grid.gateCells.near.includes(c)) at.near++
      else if (grid.gateCells.far.includes(c)) at.far++
    }
  }
  return { result, at, packed }
}

describe('spreading to a free gate (A36)', () => {
  it('off: everyone queues at the near gate; on: both gates carry people, fewer are packed, for less time, and all are in sooner', () => {
    const off = usedGates(crowd)
    const on = usedGates({ ...crowd, spreadToFreeGates: true })
    expect(off.at.far).toBeLessThan(off.at.near * 0.02)
    expect(on.at.near).toBeGreaterThan(0)
    expect(on.at.far).toBeGreaterThan(on.at.near * 0.3)
    expect(on.result.metrics.minutesAboveDanger).toBeLessThan(off.result.metrics.minutesAboveDanger)
    // The peak itself stays at the model's ceiling: a gate with more people than it can pass packs at its mouth either way.
    expect(on.packed).toBeLessThan(off.packed * 0.8)
    expect(on.result.metrics.timeToClearMin).toBeLessThan(off.result.metrics.timeToClearMin)
  }, 60_000)

  it('the plan puts volunteers on both gates, and their stop-entry counts never add up to more than the safe crowd', () => {
    const safe = 2000
    const post = (scenario: Scenario) => {
      const { result } = usedGates(scenario)
      const posts = planPosts(road, result, [], [], scenario, safe)
      const at = (x: number) => posts.find((p) => Math.abs(p.p.x - x) < 5 && Math.abs(p.p.y - 12) < 5)
      return { result, near: at(35), far: at(65) }
    }
    const off = post(crowd)
    expect(off.result.gateEntries).toBeUndefined()
    expect(off.far).toBeUndefined()
    expect(off.near!.stopEntry!.at(-1)!.people).toBe(safe)

    const on = post({ ...crowd, spreadToFreeGates: true })
    const { people, byGate } = on.result.gateEntries!
    expect(people).toBe(2500)
    // Someone pressed at a gate can step off it and on again, so the count may be a person or two over, never under.
    expect(byGate.near + byGate.far).toBeGreaterThanOrEqual(people)
    expect(byGate.near + byGate.far).toBeLessThan(people * 1.01)
    const last = (p: typeof on.near) => p!.stopEntry!.at(-1)!.people
    expect(last(on.near)).toBeGreaterThan(0)
    expect(last(on.far)).toBeGreaterThan(0)
    expect(last(on.near) + last(on.far)).toBeLessThanOrEqual(safe + 50) // each is rounded to 50
  }, 60_000)

  it('unset is exactly the same run as false, frame by frame', () => {
    const few = { ...crowd, walkers: 600 }
    const unset = runSimulation(road, few, options)
    const no = runSimulation(road, { ...few, spreadToFreeGates: false }, options)
    expect(no).toEqual(unset)
  }, 60_000)
})
