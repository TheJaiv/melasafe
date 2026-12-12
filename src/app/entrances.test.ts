import { describe, expect, it } from 'vitest'
import { pushkarTemple } from '../shared/examples'
import { newYearEvening } from '../shared/society'
import { DEFAULT_SIM_OPTIONS, type Layout, type LayoutElement, type Scenario, type Vec2 } from '../shared/types'
import { runSimulation } from '../sim/engine'
import { distanceField } from '../sim/field'
import { buildGrid, cellAt } from '../sim/grid'
import { addEntrance, buildingUnder, entranceQuestion, entrancesOf, placesToAsk, runLayout, setEntranceWidth, setOpenGround } from './entrances'
import { isMapBuilding, withoutBuildings } from './tileBuildings'

// B37: people go in only by the entrances the user marks, or the place is open ground.
const rect = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
/** A 20 m square in the middle of a 100 x 60 m ground; people come from the west. */
const ground = (hall: Vec2[] = rect(40, 20, 60, 40), more: LayoutElement[] = []): Layout => ({
  version: 1,
  name: 'A hall on a ground',
  origin: { lat: 25, lng: 83 },
  walkArea: { min: { x: 0, y: 0 }, max: { x: 100, y: 60 } },
  elements: [{ id: 'hall', kind: 'target', label: 'The hall', points: hall }, { id: 'west', kind: 'spawn', points: [{ x: 5, y: 30 }] }, ...more],
  roads: { nodes: [], segments: [] },
})
const day: Scenario = { ...newYearEvening, mode: 'normal', walkers: 300, cars: 0, twoWheelers: 0, arrivalStartMin: 0, arrivalEndMin: 4, durationMin: 8, spreadToFreeGates: true }

describe('the way in to the place people go (B37)', () => {
  it('people walk round to a 3 m entrance on the far side, and nobody gets in anywhere else', () => {
    const layout = runLayout(addEntrance(ground(), 'hall', { x: 62, y: 30 })!, null)
    const result = runSimulation(layout, day, { ...DEFAULT_SIM_OPTIONS, frameEverySec: 2 })
    const grid = buildGrid(layout, 1)
    expect(result.gateEntries!.people).toBe(300)
    expect(result.gateEntries!.byGate['entrance-1']).toBeGreaterThanOrEqual(300)
    let round = 0
    let first = Infinity
    for (const f of result.frames) {
      for (let i = 0; i < f.people.length; i += 2) {
        const p = { x: f.people[i], y: f.people[i + 1] }
        expect(grid.blocked[cellAt(grid, p)]).toBe(0)
        if (p.x > 40 && p.x < 60 && (p.y < 19 || p.y > 41)) round++
        if (p.x > 42 && p.x < 58 && p.y > 22 && p.y < 38) first = Math.min(first, f.tSec)
      }
    }
    expect(round).toBeGreaterThan(300) // seen walking along its north and south walls
    // 35 m straight to the west wall takes 26 s; round to the east side is over 75 m, so nobody is inside before 45 s.
    expect(first).toBeGreaterThan(45)
  }, 30_000)

  it('inside an L-shaped place people walk round the corner to the far wing, and do not press on the wall', () => {
    // The entrance is at the south end of the long wing; the other wing runs east from its north end.
    const ell: Vec2[] = [{ x: 30, y: 5 }, { x: 42, y: 5 }, { x: 42, y: 43 }, { x: 90, y: 43 }, { x: 90, y: 55 }, { x: 30, y: 55 }]
    const layout = runLayout(addEntrance(ground(ell), 'hall', { x: 36, y: 4 })!, null)
    // 600 people on 1,000 m²: no crowd at all if they spread out. Nobody has been in 5 minutes yet, so nobody is leaving.
    const result = runSimulation(layout, { ...day, walkers: 600, arrivalEndMin: 4, durationMin: 5 }, { ...DEFAULT_SIM_OPTIONS, frameEverySec: 10 })
    const last = result.frames.at(-1)!
    const east = Array.from(last.people).filter((x, i) => i % 2 === 0 && x > 45 && last.people[i + 1] > 43).length
    expect(east).toBeGreaterThan(150)
    // At the corner on the straight line from the entrance to the far wing.
    const corner = Array.from(last.people).filter((x, i) => i % 2 === 0 && x > 39 && x < 42 && last.people[i + 1] > 10 && last.people[i + 1] < 42).length
    expect(corner).toBeLessThan(90)
  }, 30_000)

  it('asks, and gives no run, until the place has an entrance or is open ground', () => {
    const bare = ground()
    expect(entranceQuestion(bare)).toBe('Where do people go in? Tap the edge of The hall where the entrance is.')
    expect(entranceQuestion(addEntrance(bare, 'hall', { x: 41, y: 30 })!)).toBeNull()
    const open = setOpenGround(bare, 'hall', true)
    expect(entranceQuestion(open)).toBeNull()
    expect(runLayout(open, null)).toEqual(open) // no walls on open ground
    expect(entranceQuestion(setOpenGround(open, 'hall', false))).not.toBeNull()
    // Two places: the second is asked for too.
    const two = ground(undefined, [{ id: 'stage', kind: 'target', points: rect(80, 20, 90, 40) }])
    expect(placesToAsk(addEntrance(two, 'hall', { x: 40, y: 30 })!).map((t) => t.id)).toEqual(['stage'])
  })

  it('puts the entrance on the outline where it was tapped, names its side, and ignores a double tap or one far away', () => {
    const one = addEntrance(ground(), 'hall', { x: 63, y: 27 })!
    const [gate] = entrancesOf(one, one.elements[0])
    expect(gate).toMatchObject({ kind: 'gate', role: 'both', width: 3, label: 'Entrance 1 (east side)', points: [{ x: 60, y: 25.5 }, { x: 60, y: 28.5 }] })
    expect(addEntrance(one, 'hall', { x: 61, y: 28 })).toBe(one)
    expect(addEntrance(one, 'hall', { x: 90, y: 30 })).toBeNull()
    const two = addEntrance(one, 'hall', { x: 50, y: 18 }, 2)!
    expect(entrancesOf(two, two.elements[0]).map((g) => g.label)).toEqual(['Entrance 1 (east side)', 'Entrance 2 (south side)'])
    // A tap at a corner stays on its side; a new width keeps the middle and is kept between 0.5 and 30 m.
    const corner = entrancesOf(addEntrance(ground(), 'hall', { x: 60.5, y: 39.9 })!, ground().elements[0])[0]
    expect(corner.points).toEqual([{ x: 60, y: 37 }, { x: 60, y: 40 }])
    const wide = setEntranceWidth(one, 'entrance-1', 6).elements.at(-1)!
    expect(wide).toMatchObject({ width: 6, points: [{ x: 60, y: 24 }, { x: 60, y: 30 }] })
    expect(setEntranceWidth(one, 'entrance-1', 99).elements.at(-1)!.width).toBe(30)
    expect(setEntranceWidth(one, 'entrance-1', 0).elements.at(-1)!.width).toBe(0.5)
  })

  it('a tap on a short notch puts the entrance on the long side beside it, so the wall does not open round the corner', () => {
    // A 2 m step in the east side of the hall, as the map draws some buildings.
    const notched: Vec2[] = [{ x: 40, y: 20 }, { x: 60, y: 20 }, { x: 60, y: 30 }, { x: 62, y: 30 }, { x: 62, y: 40 }, { x: 40, y: 40 }]
    const layout = addEntrance(ground(notched), 'hall', { x: 61, y: 29.5 })!
    const gate = layout.elements.at(-1)!
    expect(Math.hypot(gate.points[1].x - gate.points[0].x, gate.points[1].y - gate.points[0].y)).toBeCloseTo(3)
    expect(gate.points[0].x).toBe(gate.points[1].x) // on a north-south side, not on the 2 m step
    const result = runSimulation(runLayout(layout, null), day, { ...DEFAULT_SIM_OPTIONS, frameEverySec: 60 })
    expect(result.gateEntries!.byGate['entrance-1']).toBeGreaterThanOrEqual(result.gateEntries!.people)
  }, 30_000)

  it('a place on a building takes the outline of the whole building, and the building beside it stays blocked', () => {
    // Like the mess block at IIT BHU: the map draws the building, a piece inside it again, and a neighbour sharing a wall.
    const building = rect(40, 10, 70, 50)
    const piece = rect(42, 12, 60, 30)
    const neighbour = rect(70, 10, 90, 50)
    const buildings = [piece, neighbour, building]
    const tapped = ground(rect(45, 15, 65, 35))
    expect(buildingUnder(tapped.elements[0], buildings)).toBe(building)
    const layout = addEntrance(ground(building), 'hall', { x: 40, y: 45 })!
    const run = runLayout(layout, buildings)
    expect(run.elements.filter(isMapBuilding).map((e) => e.points)).toEqual([neighbour])
    const grid = buildGrid(run, 1)
    const metres = distanceField(grid, grid.targetCells)
    expect(metres[cellAt(grid, { x: 80, y: 30 })]).toBe(Infinity) // the neighbour is solid
    expect(metres[cellAt(grid, { x: 5, y: 30 })]).toBeLessThan(60) // and the hall can be reached
    expect(withoutBuildings(run)).toEqual(layout) // the user's own drawing comes back
  })

  it('a building the place only touches stays blocked; one the user kept their own shape on is left open', () => {
    const beside = [rect(58, 20, 80, 40)] // 2 m of the hall is on it
    expect(runLayout(addEntrance(ground(), 'hall', { x: 40, y: 30 })!, beside).elements.filter(isMapBuilding)).toHaveLength(1)
    const under = [rect(30, 10, 70, 50)]
    expect(runLayout(addEntrance(ground(), 'hall', { x: 40, y: 30 })!, under).elements.filter(isMapBuilding)).toHaveLength(0)
  })

  it('a building that shuts an entrance in is left open; one beside it is not', () => {
    const inFront = [rect(62, 10, 80, 50)]
    const layout = addEntrance(ground(), 'hall', { x: 60, y: 30 })!
    expect(runLayout(layout, [rect(60.5, 10, 80, 50)]).elements.filter(isMapBuilding)).toHaveLength(0)
    expect(runLayout(layout, inFront).elements.filter(isMapBuilding)).toHaveLength(1)
  })

  it('does not ask when drawn walls with a gate already stand round the place, and leaves such a place as it is', () => {
    const wall = (id: string, ...points: Vec2[]): LayoutElement => ({ id, kind: 'wall', points })
    const compound = ground(undefined, [
      wall('w', { x: 30, y: 10 }, { x: 70, y: 10 }, { x: 70, y: 50 }, { x: 30, y: 50 }, { x: 30, y: 10 }),
      { id: 'g', kind: 'gate', width: 4, points: [{ x: 30, y: 28 }, { x: 30, y: 32 }] },
    ])
    expect(entranceQuestion(compound)).toBeNull()
    expect(runLayout(compound, null)).toEqual(compound)
    expect(entranceQuestion(pushkarTemple)).toBeNull()
    // The same walls with a hole in them do not count.
    const open = { ...compound, elements: compound.elements.map((e) => (e.id === 'w' ? { ...e, points: e.points.slice(0, -1) } : e)) }
    expect(entranceQuestion(open)).not.toBeNull()
  })

  it('a gate in a wall the user drew just beside the place opens the place there', () => {
    const layout = ground(undefined, [
      { id: 'front', kind: 'wall', points: [{ x: 38.5, y: 0 }, { x: 38.5, y: 60 }] },
      { id: 'g', kind: 'gate', width: 4, points: [{ x: 38.5, y: 28 }, { x: 38.5, y: 32 }] },
    ])
    const grid = buildGrid(runLayout(layout, null), 1)
    expect(distanceField(grid, grid.targetCells)[cellAt(grid, { x: 5, y: 30 })]).toBeLessThan(45)
  })
})
