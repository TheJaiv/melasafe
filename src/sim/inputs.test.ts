import { describe, expect, it } from 'vitest'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { Layout, Scenario } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { createCrowd, crowdFields, stepCrowd } from './crowd'
import { runSimulation } from './engine'
import { buildGrid } from './grid'
import { mulberry32 } from './rng'

// A21: two numbers the user never saw become inputs: the share of cars that drop people off and
// leave (Scenario.dropoffShare) and how many people a target lets in a minute (throughputPerMin).

describe('dropoffShare (A21)', () => {
  it('makes the society parking overflow when guests stay (0.1)', () => {
    const result = runSimulation(shantiVihar, newYearEvening, { ...DEFAULT_SIM_OPTIONS, fast: true })
    expect(newYearEvening.dropoffShare).toBe(0.1)
    expect(result.overflowCars ?? 0).toBeGreaterThan(0)
  })

  it('parks fewer cars when most drop off and leave', () => {
    const stay = runSimulation(shantiVihar, newYearEvening, { ...DEFAULT_SIM_OPTIONS, fast: true })
    const go = runSimulation(shantiVihar, { ...newYearEvening, dropoffShare: 0.9 }, { ...DEFAULT_SIM_OPTIONS, fast: true })
    const parked = (r: typeof stay) => (r.lots ?? []).reduce((sum, l) => sum + l.carsParked, 0)
    expect(parked(go)).toBeLessThan(parked(stay))
    expect(go.overflowCars ?? 0).toBe(0)
  })
})

const box = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]

/** Open ground, a 10 x 10 m target at the east end, people arriving 40 m to the west. */
function queueVenue(throughputPerMin?: number): Layout {
  return {
    version: 1,
    name: 'queue',
    origin: { lat: 0, lng: 0 },
    walkArea: { min: { x: 0, y: 0 }, max: { x: 80, y: 40 } },
    elements: [
      { id: 'target', kind: 'target', throughputPerMin, points: box(60, 15, 70, 25) },
      { id: 'spawn', kind: 'spawn', points: [{ x: 20, y: 20 }] },
    ],
    roads: { nodes: [], segments: [] },
  }
}

const arrivals: Scenario = {
  name: 'rush',
  mode: 'normal',
  walkers: 600,
  cars: 0,
  twoWheelers: 0,
  peoplePerCar: 3,
  arrivalStartMin: 0,
  arrivalEndMin: 5,
  durationMin: 40,
  seed: 3,
}

/** People who have got onto the target, minute by minute. */
function servedByMinute(layout: Layout, minutes: number): number[] {
  const grid = buildGrid(layout, 1)
  const fields = crowdFields(grid)
  const crowd = createCrowd(grid, arrivals, mulberry32(arrivals.seed))
  const served: number[] = []
  for (let t = 0.5; t <= minutes * 60; t += 0.5) {
    stepCrowd(crowd, grid, fields, 0.5)
    if (t % 60 === 0) served.push(crowd.reached)
  }
  return served
}

describe('throughputPerMin (A21)', () => {
  it('lets 30 a minute in, so 600 arrivals in 5 minutes queue for about 20 minutes', () => {
    const served = servedByMinute(queueVenue(30), 25)
    served.forEach((n, m) => expect(n, `minute ${m + 1}`).toBeLessThanOrEqual(30 * (m + 1) + 1))
    expect(served[14]).toBeLessThan(600) // still a queue at 15 minutes
    expect(served[14]).toBeGreaterThan(30 * 15 * 0.8) // and it moves at about the set rate
    expect(served[24]).toBe(600) // gone by 25 minutes
  })

  it('changes nothing when it is not set', () => {
    const served = servedByMinute(queueVenue(undefined), 8)
    expect(served[7]).toBe(600) // everyone in soon after the 5 minutes of arrivals
  })
})
