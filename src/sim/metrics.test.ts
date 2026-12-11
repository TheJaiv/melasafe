import { describe, expect, it } from 'vitest'
import type { Layout, Scenario } from '../shared/types'
import { addPerson, createCrowd, WALKING_IN } from './crowd'
import { buildGrid, cellAt } from './grid'
import { densityPerPerson, MetricsTracker } from './metrics'
import { mulberry32 } from './rng'

const scenario: Scenario = {
  name: 'test', mode: 'normal', walkers: 0, cars: 0, twoWheelers: 0, peoplePerCar: 3,
  arrivalStartMin: 0, arrivalEndMin: 1, durationMin: 30, seed: 1,
}

function scene(elements: Layout['elements'] = []) {
  const grid = buildGrid(
    {
      version: 1, name: 'test', origin: { lat: 0, lng: 0 },
      walkArea: { min: { x: 0, y: 0 }, max: { x: 20, y: 20 } },
      elements, roads: { nodes: [], segments: [] },
    },
    1,
  )
  const crowd = createCrowd(grid, scenario, mulberry32(1))
  /** `each` people in every cell of a block whose south-west cell is (col, row). */
  const pack = (col: number, row: number, cols: number, rows: number, each: number) => {
    for (let c = col; c < col + cols; c++) {
      for (let r = row; r < row + rows; r++) {
        for (let k = 0; k < each; k++) addPerson(crowd, grid, cellAt(grid, { x: c + 0.5, y: r + 0.5 }), WALKING_IN)
      }
    }
  }
  return { grid, crowd, pack }
}

describe('densityPerPerson', () => {
  it('is 5 in the middle of 45 people packed into 9 cells', () => {
    const { grid, crowd, pack } = scene()
    pack(5, 5, 3, 3, 5)
    const density = densityPerPerson(crowd, grid)
    expect(density).toHaveLength(45)
    expect(Math.max(...density)).toBeCloseTo(5, 5)
  })

  it('counts only ground people can stand on', () => {
    // A lane 1 m wide between two walls: 3 cells of ground, not 9.
    const { grid, crowd, pack } = scene([
      { id: 'a', kind: 'wall', points: [{ x: 0, y: 4.5 }, { x: 20, y: 4.5 }] },
      { id: 'b', kind: 'wall', points: [{ x: 0, y: 6.5 }, { x: 20, y: 6.5 }] },
    ])
    pack(5, 5, 3, 1, 4)
    expect(Math.max(...densityPerPerson(crowd, grid))).toBeCloseTo(4, 5)
  })

  it('is empty for an empty crowd', () => {
    const { grid, crowd } = scene()
    expect(densityPerPerson(crowd, grid)).toHaveLength(0)
  })
})

describe('MetricsTracker', () => {
  it('counts 3 minutes above danger', () => {
    const { grid, crowd, pack } = scene()
    const tracker = new MetricsTracker()
    tracker.observe(0, crowd, grid)
    pack(5, 5, 3, 3, 6)
    for (let t = 30; t <= 180; t += 30) tracker.observe(t, crowd, grid)
    crowd.count = 0
    for (let t = 210; t <= 600; t += 30) tracker.observe(t, crowd, grid)
    expect(tracker.result().minutesAboveDanger).toBe(3)
  })

  it('remembers the worst moment and where it was', () => {
    const { grid, crowd, pack } = scene()
    const tracker = new MetricsTracker()
    pack(2, 2, 1, 1, 3)
    tracker.observe(10, crowd, grid)
    pack(10, 12, 3, 3, 7)
    tracker.observe(20, crowd, grid)
    crowd.count = 3
    tracker.observe(30, crowd, grid)
    const m = tracker.result()
    expect(m.peakDensity).toBeCloseTo(7, 5)
    expect(m.peakDensityAtSec).toBe(20)
    expect(Math.hypot(m.peakDensityAt.x - 11.5, m.peakDensityAt.y - 13.5)).toBeLessThan(1)
  })

  it('reports when the last person arrived, or the end of the run if some never did', () => {
    const { grid, crowd } = scene()
    const tracker = new MetricsTracker()
    crowd.waiting = 2
    tracker.observe(600, crowd, grid)
    expect(tracker.result().timeToClearMin).toBe(10)
    crowd.waiting = 0
    crowd.lastReachedSec = 660
    tracker.observe(1200, crowd, grid)
    expect(tracker.result().timeToClearMin).toBe(11)
  })

  it('keeps the longest jam and the latest car delay', () => {
    const { grid, crowd } = scene()
    const tracker = new MetricsTracker()
    tracker.observe(1, crowd, grid, { jamLengthM: 300, avgDelayMin: 1 })
    tracker.observe(2, crowd, grid, { jamLengthM: 100, avgDelayMin: 4 })
    expect(tracker.result()).toMatchObject({ maxJamLengthM: 300, avgCarDelayMin: 4 })
  })

  it('is all zeros for a run with nobody', () => {
    expect(new MetricsTracker().result()).toEqual({
      peakDensity: 0, peakDensityAt: { x: 0, y: 0 }, peakDensityAtSec: 0,
      minutesAboveDanger: 0, maxJamLengthM: 0, avgCarDelayMin: 0, timeToClearMin: 0,
    })
  })
})
