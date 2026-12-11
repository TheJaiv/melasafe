import { describe, expect, it } from 'vitest'
import type { Layout, Scenario } from '../shared/types'
import { createCrowd, crowdFields, stepCrowd, type Crowd } from './crowd'
import { buildGrid } from './grid'
import { mulberry32 } from './rng'
import { bottleneckRoom } from './validate'

// A27: gates one grid cell wide used to jam for good. People in the cell before the gate,
// pressed against its edge and turned a little sideways, pushed into the full cell beside them
// instead of stepping into the empty gate. They now slide along, as they already did at walls.

const scenario = (over: Partial<Scenario>): Scenario => ({
  name: 'gates',
  mode: 'normal',
  walkers: 200,
  cars: 0,
  twoWheelers: 0,
  peoplePerCar: 3,
  arrivalStartMin: 0,
  arrivalEndMin: 1,
  durationMin: 30,
  seed: 1,
  ...over,
})

function run(layout: Layout, s: Scenario, maxSec: number, done = (c: Crowd) => c.reached >= s.walkers || c.stuck > 0) {
  const grid = buildGrid(layout, 1)
  const fields = crowdFields(grid)
  const crowd = createCrowd(grid, s, mulberry32(s.seed))
  let t = 0
  while (t < maxSec && !done(crowd)) {
    stepCrowd(crowd, grid, fields, 0.5)
    t += 0.5
  }
  return { crowd, t }
}

describe('one-cell gates (A27)', () => {
  // The gate passes at most 82 people per metre per minute (1.09/s at 0.8 m, 1.37/s at 1 m), and A24
  // measured about 1 person a second through them, so 200 people need about 200 s; 300 s leaves room.
  it.each([0.8, 1.0])('lets 200 people out of a room by a %s m opening in under 5 minutes', (width) => {
    const { crowd, t } = run(bottleneckRoom(width), scenario({ mode: 'exit-all' }), 600)
    expect(crowd.reached).toBe(200)
    expect(crowd.stuck).toBe(0)
    expect(t).toBeLessThan(300)
  })

  it('lets 200 people in by a 1 m gate', () => {
    // Open both ways: with an entry-only gate, the first people to finish their 5 minutes inside
    // would rightly count as stuck, since the room has no way out.
    const layout = bottleneckRoom(1.0)
    layout.elements = layout.elements.map((e) => (e.kind === 'gate' ? { ...e, role: 'both' } : e))
    const { crowd, t } = run(layout, scenario({}), 900)
    expect(crowd.reached).toBe(200)
    expect(crowd.stuck).toBe(0)
    expect(t).toBeLessThan(450)
  })

  it('still counts people who truly cannot get in as stuck', () => {
    const layout = bottleneckRoom(1.0)
    layout.elements = layout.elements.filter((e) => e.kind !== 'gate') // walled in, no way through
    const { crowd } = run(layout, scenario({ walkers: 50 }), 120, (c) => c.stuck >= 50)
    expect(crowd.reached).toBe(0)
    expect(crowd.stuck).toBe(50)
  })
})
