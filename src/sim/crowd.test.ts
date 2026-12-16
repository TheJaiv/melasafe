import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import type { Layout, LayoutElement, Scenario } from '../shared/types'
import { createCrowd, crowdFields, stepCrowd, type Crowd } from './crowd'
import { buildGrid, type Grid } from './grid'
import { mulberry32 } from './rng'

const scenario = (over: Partial<Scenario> = {}): Scenario => ({
  name: 'test',
  mode: 'normal',
  walkers: 100,
  cars: 0,
  twoWheelers: 0,
  peoplePerCar: 3,
  arrivalStartMin: 0,
  arrivalEndMin: 1,
  durationMin: 30,
  seed: 1,
  ...over,
})

/** An open corridor with the spawn at the west end and the target at the east end. */
function corridor(length: number, width: number, targetLength: number): Grid {
  const layout: Layout = {
    version: 1,
    name: 'corridor',
    origin: { lat: 0, lng: 0 },
    walkArea: { min: { x: 0, y: 0 }, max: { x: length, y: width } },
    elements: [
      { id: 's', kind: 'spawn', points: [{ x: 0.5, y: width / 2 }] },
      { id: 't', kind: 'target', points: [{ x: length - targetLength, y: 0 }, { x: length, y: 0 }, { x: length, y: width }, { x: length - targetLength, y: width }] },
    ],
    roads: { nodes: [], segments: [] },
  }
  return buildGrid(layout, 1)
}

function run(grid: Grid, s: Scenario, steps: number, each?: (c: Crowd) => void, dt = 0.5): Crowd {
  const crowd = createCrowd(grid, s, mulberry32(s.seed))
  const fields = crowdFields(grid)
  for (let k = 0; k < steps; k++) {
    stepCrowd(crowd, grid, fields, dt)
    each?.(crowd)
  }
  return crowd
}

/** People per cell, counted from positions rather than from the crowd's own books. */
function fullest(crowd: Crowd, grid: Grid): number {
  const counts = new Map<number, number>()
  let max = 0
  let inWall = 0
  for (let i = 0; i < crowd.count; i++) {
    const c = Math.floor(crowd.y[i] - grid.origin.y) * grid.w + Math.floor(crowd.x[i] - grid.origin.x)
    inWall += grid.blocked[c]
    const n = (counts.get(c) ?? 0) + 1
    counts.set(c, n)
    max = Math.max(max, n)
  }
  expect(inWall).toBe(0)
  return max
}

describe('mulberry32', () => {
  it('repeats for the same seed and differs for another', () => {
    const take = (seed: number) => Array.from({ length: 5 }, mulberry32(seed))
    expect(take(7)).toEqual(take(7))
    expect(take(7)).not.toEqual(take(8))
    for (const v of take(7)) expect(v >= 0 && v < 1).toBe(true)
  })
})

// Long limit: these run thousands of steps, and some laptops are 5 times slower than others.
describe('crowd', { timeout: 60_000 }, () => {
  it('gives identical positions for the same seed', () => {
    const grid = buildGrid(exampleTemple, 1)
    const s = { ...exampleEveningRush, arrivalEndMin: 2 }
    const a = run(grid, s, 100)
    const b = run(grid, s, 100)
    expect(a.count).toBeGreaterThan(50)
    expect(b.count).toBe(a.count)
    expect(b.x).toEqual(a.x)
    expect(b.y).toEqual(a.y)
    expect(run(grid, { ...s, seed: 43 }, 100).x).not.toEqual(a.x)
  })

  it('walks one person down an empty corridor at 1.34 m/s', () => {
    const grid = corridor(100, 1, 5)
    const crowd = createCrowd(grid, scenario({ walkers: 1, arrivalEndMin: 0 }), mulberry32(1))
    const fields = crowdFields(grid)
    stepCrowd(crowd, grid, fields, 0.5)
    const from = crowd.x[0]
    for (let k = 0; k < 60; k++) stepCrowd(crowd, grid, fields, 0.5)
    expect((crowd.x[0] - from) / 30).toBeCloseTo(1.34, 1)
  })

  it('walks at the same speed with a long step', () => {
    const grid = corridor(100, 1, 5)
    const crowd = createCrowd(grid, scenario({ walkers: 1, arrivalEndMin: 0 }), mulberry32(1))
    const fields = crowdFields(grid)
    stepCrowd(crowd, grid, fields, 2)
    const from = crowd.x[0]
    for (let k = 0; k < 15; k++) stepCrowd(crowd, grid, fields, 2)
    expect((crowd.x[0] - from) / 30).toBeCloseTo(1.34, 1)
  })

  it('never puts more than 8 people in a cell, or anyone in a wall', () => {
    const grid = buildGrid(exampleTemple, 1)
    const s = scenario({ walkers: 4000, arrivalEndMin: 3 })
    let max = 0
    run(grid, s, 1600, (c) => {
      if (Math.round(c.tSec * 2) % 40 === 0) max = Math.max(max, fullest(c, grid))
    })
    expect(max).toBeGreaterThan(4) // the gate really does fill up
    expect(max).toBeLessThanOrEqual(8)
  })

  it('brings everyone to the target and then out again', () => {
    const crowd = run(corridor(60, 4, 20), scenario({ walkers: 200 }), 2400)
    expect(crowd.reached).toBe(200)
    expect(crowd.waiting).toBe(0)
    expect(crowd.lastReachedSec).toBeGreaterThan(30)
    expect(crowd.count).toBe(0)
  })

  it('lets people going in and coming out squeeze past in a packed lane', () => {
    const crowd = run(corridor(60, 2, 25), scenario({ walkers: 600, arrivalEndMin: 8, mode: 'rush' }), 14400)
    expect(crowd.reached).toBe(600)
    expect(crowd.count).toBe(0)
  })

  it('lets 82 people a minute through each metre of gate', () => {
    const elements = exampleTemple.elements.filter((e) => e.kind !== 'gate')
    for (const width of [2, 4]) {
      const gate: LayoutElement = { id: 'g', kind: 'gate', role: 'both', width, points: [{ x: -2, y: -20 }, { x: 2, y: -20 }] }
      const walls: LayoutElement = { id: 'w2', kind: 'wall', points: [{ x: -2, y: -20 }, { x: 2, y: -20 }] }
      const spawn: LayoutElement = { id: 's', kind: 'spawn', points: [{ x: 0, y: -30 }] }
      const grid = buildGrid({ ...exampleTemple, elements: [...elements.filter((e) => e.kind === 'wall' || e.kind === 'target'), walls, spawn, gate] }, 1)
      const s = scenario({ walkers: 100 * width, arrivalEndMin: 0 })
      const inside = (c: Crowd) => Array.from({ length: c.count }, (_, i) => c.y[i]).filter((y) => y > -19).length
      let at60 = 0
      let at30 = 0
      run(grid, s, 120, (c) => {
        if (c.tSec === 30) at30 = inside(c)
        if (c.tSec === 60) at60 = inside(c)
      })
      const perMetrePerMin = ((at60 - at30) * 2) / width
      expect(perMetrePerMin).toBeLessThanOrEqual(86)
      expect(perMetrePerMin).toBeGreaterThan(40)
    }
  })

  it('brings 60% of a rush in the middle fifth of the window', () => {
    const grid = corridor(60, 20, 20)
    const s = scenario({ mode: 'rush', walkers: 500, arrivalEndMin: 50 })
    const seen: Record<number, number> = {}
    run(grid, s, 50 * 120, (c) => {
      seen[c.tSec] = c.nextArrival
    })
    expect(seen[30 * 60] - seen[20 * 60]).toBeCloseTo(300, -1)
    expect(seen[50 * 60]).toBe(500)
  })

  it('starts exit-all on the target and empties it', () => {
    const grid = buildGrid(exampleTemple, 1)
    const s = scenario({ mode: 'exit-all', walkers: 500 })
    const start = createCrowd(grid, s, mulberry32(1))
    const target = new Set(grid.targetCells)
    expect(start.count).toBe(500)
    for (let i = 0; i < start.count; i++) expect(target.has(start.cell[i])).toBe(true)
    const end = run(grid, s, 2400)
    expect(end.count).toBe(0)
    expect(end.reached).toBe(500)
  })

  it('spills an exit-all crowd around a target that is too small', () => {
    const grid = buildGrid(exampleTemple, 1)
    const crowd = createCrowd(grid, scenario({ mode: 'exit-all', walkers: 4000 }), mulberry32(1))
    expect(crowd.count).toBe(4000)
    expect(fullest(crowd, grid)).toBeLessThanOrEqual(4)
  })

  it('uses the exit gate to leave and the entry gate to come in', () => {
    const elements: LayoutElement[] = [
      ...exampleTemple.elements.filter((e) => e.kind !== 'gate'),
      { id: 'in', kind: 'gate', role: 'entry', points: [{ x: -2, y: -20 }, { x: 2, y: -20 }] },
      { id: 'out', kind: 'gate', role: 'exit', points: [{ x: -2, y: 40 }, { x: 2, y: 40 }] },
    ]
    const grid = buildGrid({ ...exampleTemple, elements }, 1)
    const fields = crowdFields(grid)
    expect(fields[0][grid.gateCells.out[0]]).toBe(Infinity)
    expect(fields[1][grid.gateCells.in[0]]).toBe(Infinity)
    const crowd = run(grid, scenario({ walkers: 50 }), 2400)
    expect(crowd.reached).toBe(50)
    expect(crowd.count).toBe(0)
  })

  it('says so when the target cannot be reached, and does not hang', () => {
    const elements = exampleTemple.elements
      .filter((e) => e.kind !== 'gate')
      .concat({ id: 'shut', kind: 'wall', points: [{ x: -2, y: -20 }, { x: 2, y: -20 }] })
    const crowd = run(buildGrid({ ...exampleTemple, elements }, 1), scenario({ walkers: 50 }), 200)
    expect(crowd.stuck).toBe(50)
    expect(crowd.waiting).toBe(0)
    expect(crowd.count).toBe(0)
  })

  it('counts everyone as stuck when they all leave and no gate lets them out', () => {
    const entryOnly = { ...exampleTemple, elements: exampleTemple.elements.map((e) => (e.kind === 'gate' ? { ...e, role: 'entry' as const } : e)) }
    const crowd = createCrowd(buildGrid(entryOnly, 1), scenario({ mode: 'exit-all', walkers: 500 }), mulberry32(1))
    expect(crowd.count).toBe(0)
    expect(crowd.stuck).toBe(500)
    expect(createCrowd(buildGrid(exampleTemple, 1), scenario({ mode: 'exit-all', walkers: 500 }), mulberry32(1)).stuck).toBe(0)
  })

  it('runs with no walkers and with an empty layout', () => {
    expect(run(buildGrid(exampleTemple, 1), scenario({ walkers: 0 }), 10).count).toBe(0)
    const empty = buildGrid({ ...exampleTemple, elements: [] }, 1)
    expect(run(empty, scenario({ walkers: 10 }), 200).stuck).toBe(10)
    expect(run(empty, scenario({ walkers: 10, mode: 'exit-all' }), 200).count).toBe(0)
  })
})
