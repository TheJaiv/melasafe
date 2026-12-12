import { describe, expect, it } from 'vitest'
import type { Layout, LayoutElement, Scenario, Vec2 } from '../shared/types'
import { runSimulation } from './engine'
import { candidateFixes, holdingFix } from './fixit'

// A38: a lawn lies between the bus stand (west) and the hall (east). A 4 m path goes round its south side to the hall's 3 m gate.
const path: Vec2[] = [{ x: 5, y: 30 }, { x: 5, y: 6 }, { x: 66, y: 6 }, { x: 66, y: 30 }, { x: 72, y: 30 }]
const ground = (over: Partial<Layout> = {}): Layout => ({
  version: 1,
  name: 'A lawn and a hall',
  origin: { lat: 0, lng: 0 },
  walkArea: { min: { x: 0, y: 0 }, max: { x: 100, y: 60 } },
  elements: [
    { id: 'bus', kind: 'spawn', points: [{ x: 5, y: 30 }] },
    { id: 'hall', kind: 'target', walled: true, points: [{ x: 72, y: 15 }, { x: 95, y: 15 }, { x: 95, y: 45 }, { x: 72, y: 45 }] },
    { id: 'wall', kind: 'wall', points: [{ x: 72, y: 15 }, { x: 95, y: 15 }, { x: 95, y: 45 }, { x: 72, y: 45 }, { x: 72, y: 15 }] },
    { id: 'door', kind: 'gate', width: 3, label: 'Entrance 1 (west side)', points: [{ x: 72, y: 28.5 }, { x: 72, y: 31.5 }] },
  ] as LayoutElement[],
  roads: { nodes: [], segments: [] },
  ...over,
})
const day = (walkers: number): Scenario => ({
  name: 'To the hall', mode: 'normal', walkers, cars: 0, twoWheelers: 0, peoplePerCar: 1,
  arrivalStartMin: 0, arrivalEndMin: 4, durationMin: 5, seed: 4, spreadToFreeGates: true,
})
const options = { cellSize: 1, dtSec: 0.5, frameEverySec: 5, fast: false }

/** People seen between the bus stand and the far path, over the run: those on the south path, and those on the lawn. */
function where(layout: Layout, walkers: number) {
  let onPath = 0
  let onLawn = 0
  let byTheDoor = 0
  for (const f of runSimulation(layout, day(walkers), options).frames) {
    for (let i = 0; i < f.people.length; i += 2) {
      const [x, y] = [f.people[i], f.people[i + 1]]
      if (x > 12 && x < 60) y < 9 ? onPath++ : onLawn++
      if (x > 55 && x < 63.5 && y > 12 && y < 50) byTheDoor++
    }
  }
  return { onPath, onLawn, byTheDoor }
}

describe('people keep to roads and paths (A38)', () => {
  it('without paths people cut across the lawn; with a path round it they take the path', () => {
    const free = where(ground(), 200)
    expect(free.onPath).toBeLessThan(free.onLawn * 0.05)
    const kept = where(ground({ walkways: [{ points: path, width: 4 }] }), 200)
    expect(kept.onLawn).toBeLessThan(kept.onPath * 0.05)
  }, 30_000)

  it('when the path by the door is full, people wait on the lawn beside it', () => {
    const layout = ground({ walkways: [{ points: path, width: 4 }] })
    const few = where(layout, 200).byTheDoor // a few stray off its edge
    const many = where(layout, 3000).byTheDoor
    expect(few).toBeLessThan(60)
    expect(many).toBeGreaterThan(few * 30) // 15 times the people, over 30 times as many on the lawn
  }, 60_000)

  it('no walkways, or none in the list, is exactly the run as before', () => {
    const before = runSimulation(ground(), day(200), options)
    expect(runSimulation(ground({ walkways: [] }), day(200), options)).toEqual(before)
  }, 30_000)

  it('cuts across when the way round is more than 2.5 times as long', () => {
    // From the middle of the lawn the door is 32 m away; by the path it is 93 m.
    const near = ground({ walkways: [{ points: [{ x: 40, y: 30 }, { x: 40, y: 1 }, { x: 69, y: 1 }, { x: 69, y: 30 }, { x: 72, y: 30 }], width: 4 }] })
    near.elements = near.elements.map((e) => (e.id === 'bus' ? { ...e, points: [{ x: 40, y: 30 }] } : e))
    const far = where(near, 200)
    expect(far.onPath).toBeLessThan(far.onLawn * 0.05)
  }, 30_000)

  it('offers the lawn as the holding area when it is big enough and near the door', () => {
    const event = { ...day(3000), mode: 'rush' as const, arrivalEndMin: 60, durationMin: 90 }
    const lawn: Vec2[] = [{ x: 10, y: 10 }, { x: 62, y: 10 }, { x: 62, y: 50 }, { x: 10, y: 50 }]
    expect(holdingFix(ground(), event, 100)!.description).toMatch(/^Hold people in a pen of about \d+ m² before the entrance, and let in \d+ every 5 minutes$/)
    expect(holdingFix(ground({ openGround: [lawn] }), event, 100)!.description).toMatch(
      /^Hold people on the open ground west of Entrance 1 \(about 2,100 m²\), and let in \d+ every 5 minutes$/,
    )
    const patch: Vec2[] = [{ x: 60, y: 20 }, { x: 66, y: 20 }, { x: 66, y: 26 }, { x: 60, y: 26 }]
    expect(holdingFix(ground({ openGround: [patch] }), event, 100)!.description).toContain('in a pen of')
    expect(candidateFixes(ground({ openGround: [lawn] })).length).toBeGreaterThan(0) // the other fixes still work
  })
})
