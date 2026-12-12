import { describe, expect, it } from 'vitest'
import { pushkarTemple } from '../shared/examples'
import type { Layout, LayoutElement, Scenario } from '../shared/types'
import { runSimulation } from './engine'
import { buildGrid } from './grid'
import { sharesDiffer, spawnShares } from './shares'

// A35: people on foot come to two points, one at each end of a 100 m field; the target is in the middle.
const field = (west?: number, east?: number): Layout => ({
  version: 1,
  name: 'Two ways in',
  origin: { lat: 0, lng: 0 },
  walkArea: { min: { x: 0, y: 0 }, max: { x: 100, y: 30 } },
  elements: [
    { id: 'west', kind: 'spawn', label: 'Bus stand', points: [{ x: 4, y: 15 }], ...(west !== undefined && { share: west }) },
    { id: 'east', kind: 'spawn', label: 'Station', points: [{ x: 96, y: 15 }], ...(east !== undefined && { share: east }) },
    { id: 'middle', kind: 'target', points: [{ x: 45, y: 10 }, { x: 55, y: 10 }, { x: 55, y: 20 }, { x: 45, y: 20 }] },
  ] as LayoutElement[],
  roads: { nodes: [], segments: [] },
})
const day: Scenario = {
  name: 'Two ways in', mode: 'normal', walkers: 1000, cars: 0, twoWheelers: 0, peoplePerCar: 1,
  // Over before anyone has spent their 5 minutes inside and walks back out past the arrival points.
  arrivalStartMin: 0, arrivalEndMin: 4, durationMin: 5, seed: 5,
}
const options = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: false }

/** The part of the people near an end of the field who are at the west end, over the run. */
function westPart(layout: Layout): number {
  let west = 0
  let east = 0
  for (const f of runSimulation(layout, day, options).frames) {
    for (let i = 0; i < f.people.length; i += 2) {
      if (f.people[i] < 20) west++
      else if (f.people[i] > 80) east++
    }
  }
  return west / (west + east)
}

describe('a share of arrivals on each arrival point (A35)', () => {
  it('shares 3 and 1 put 70 to 80% of the people at the first point', () => {
    const part = westPart(field(3, 1))
    expect(part).toBeGreaterThan(0.7)
    expect(part).toBeLessThan(0.8)
  }, 30_000)

  it('0 means nobody comes from there', () => {
    expect(westPart(field(0, 1))).toBe(0)
  }, 30_000)

  it('all shares 1, or all the same, is exactly the run with none set', () => {
    const unset = runSimulation(field(), day, options)
    expect(runSimulation(field(1, 1), day, options)).toEqual(unset)
    expect(runSimulation(field(2, 2), day, options)).toEqual(unset)
    expect(runSimulation(field(undefined, 1), day, options)).toEqual(unset)
    expect(buildGrid(field(1, 1), 1).spawnParts).toBeUndefined()
  }, 60_000)

  it('works out each point’s part, and ignores bad numbers', () => {
    expect([...spawnShares(field(3, 1)).values()]).toEqual([0.75, 0.25])
    expect([...spawnShares(field(3)).values()]).toEqual([0.75, 0.25])
    expect([...spawnShares(field(0, 0)).values()]).toEqual([0.5, 0.5])
    expect([...spawnShares(field(-2, Number.NaN)).values()]).toEqual([0.5, 0.5])
    expect(sharesDiffer(field(2, 2))).toBe(false)
    expect(sharesDiffer(pushkarTemple)).toBe(false)
  })
})
