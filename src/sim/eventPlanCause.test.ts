import { describe, expect, it } from 'vitest'
import { elphinstoneBridge, elphinstoneMorning } from '../shared/backtest'
import { newYearEvening, shantiVihar } from '../shared/society'
import { DEFAULT_SIM_OPTIONS, type Layout, type LayoutElement, type Scenario } from '../shared/types'
import { runSimulation } from './engine'
import { buildEventPlan, parkingCause } from './eventPlan'

// A33: the main cause says what is really short, and everyone-leaves runs never say "arriving".
const opts = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 10 }

describe('what sets the limit (A33)', () => {
  it('Shanti Vihar: the crowd is fine and cars overflow, so the main cause is the parking', () => {
    const plan = buildEventPlan(shantiVihar, newYearEvening, runSimulation(shantiVihar, newYearEvening, opts))
    expect(plan.overflowCars).toBeGreaterThan(0)
    expect(plan.limitBecause).toBe(`Parking: 2 lots hold 70 cars, ${70 + plan.overflowCars} come, ${plan.overflowCars} find no space`)
    expect(plan.crowdNote).toMatch(/^Nothing is short here/)
  }, 60000)

  it('Elphinstone: an everyone-leaves run never says "arriving", and the crowd stays the cause', () => {
    const plan = buildEventPlan(elphinstoneBridge, elphinstoneMorning, runSimulation(elphinstoneBridge, elphinstoneMorning, opts))
    expect(JSON.stringify(plan)).not.toMatch(/arriv/i)
    expect(plan.limitBecause).toMatch(/leaving at the peak/)
    expect(plan.crowdNote).toBeUndefined()
  }, 60000)

  it('the parking line for one lot and for none', () => {
    const lot = { lotId: 'p', label: 'Parking A', capacity: 30, carsParked: 30, fillOrder: 1 }
    expect(parkingCause([lot], 5)).toBe('Parking: 1 lot holds 30 cars, 35 come, 5 find no space')
    expect(parkingCause([], 12)).toBe('Parking: none is marked, and 12 cars find no space')
  })
})

// A39: an answer that is "Not safe" used to go on "Nothing is short here", because the line set the gate only against the people
// arriving. Here people come for 5 minutes and go back out by the same entrance while the rush is still on.
describe('a crowd that jams at a wide enough entrance (A39)', () => {
  const H = 30
  const wall = (id: string, ...points: [number, number][]): LayoutElement => ({ id, kind: 'wall', points: points.map(([x, y]) => ({ x, y })) })
  const gate = (id: string, label: string, x: number, role: LayoutElement['role']): LayoutElement => ({
    id, kind: 'gate', role, width: 3, label, points: [{ x, y: 1.5 }, { x, y: -1.5 }],
  })
  const west = (role: LayoutElement['role']) => gate('west', 'Entrance 1', -H, role)
  /** A walled square, entered from the west. With `wayOut` there is an exit in the east side too. */
  const place = (gates: LayoutElement[], over: Partial<LayoutElement> = {}): Layout => ({
    version: 1, name: 'Own place', origin: { lat: 12.9, lng: 77.7 },
    walkArea: { min: { x: -100, y: -60 }, max: { x: 100, y: 60 } },
    roads: { nodes: [], segments: [] },
    elements: [
      { id: 'in', kind: 'spawn', points: [{ x: -90, y: 0 }] },
      {
        id: 'place', kind: 'target', label: 'The ground', walled: true,
        points: [{ x: -H, y: -H }, { x: H, y: -H }, { x: H, y: H }, { x: -H, y: H }],
        ...over,
      },
      ...gates,
      wall('w1', [-H, 1.5], [-H, H], [H, H], [H, gates.length > 1 ? 1.5 : 0]),
      wall('w2', [-H, -1.5], [-H, -H], [H, -H], [H, gates.length > 1 ? -1.5 : 0]),
    ],
  })
  const rush = (walkers: number): Scenario => ({
    name: 'Rush', mode: 'rush', walkers, cars: 0, twoWheelers: 0, peoplePerCar: 3,
    arrivalStartMin: 0, arrivalEndMin: 60, durationMin: 90, seed: 42,
  })
  const planOf = (layout: Layout, people: number) => buildEventPlan(layout, rush(people), runSimulation(layout, rush(people), { ...opts, fast: true }))

  it('not safe: it counts both directions, and never says nothing is short', () => {
    const plan = planOf(place([west('both')]), 2800)
    expect(plan.verdict).toBe('unsafe')
    expect(plan.limitBecause).toBe(
      'Entrance 1 is 3 m wide: about 246 people a minute (the Green Guide rate), against 280 at the peak: 140 arriving and 140 leaving the same way',
    )
  }, 60000)

  it('not safe, but both directions together still fit: it names the busiest spot, not a shortage', () => {
    const plan = planOf(place([west('both')]), 2400)
    expect(plan.verdict).toBe('unsafe')
    expect(plan.limitBecause).toMatch(
      /^Entrance 1 is 3 m wide: about 246 people a minute \(the Green Guide rate\), against 240 at the peak: 120 arriving and 120 leaving the same way\. That looks like enough, but in the simulation the busiest spot, Entrance 1, reaches [\d.]+ people per m² \(crush risk starts at 5\)\.$/,
    )
  }, 60000)

  it('counts no more people leaving than the queue inside lets through', () => {
    const plan = planOf(place([{ ...west('both'), width: 1 }], { throughputPerMin: 60 }), 1400)
    expect(plan.limitBecause).toMatch(/^Entrance 1 is 1 m wide: about 82 people a minute .* against 130 at the peak: 70 arriving and 60 leaving the same way$/)
  }, 60000)

  it('counts only the people arriving when people stay, or have a way out of their own', () => {
    const stays = planOf(place([west('both')], { capacity: 100_000 }), 2800)
    const wayOut = planOf(place([west('entry'), gate('east', 'Exit', H, 'exit')]), 2800)
    expect(stays.verdict).toBe('unsafe')
    expect(stays.limitBecause).toMatch(/against 140 arriving at the peak\. That looks like enough, but in the simulation the busiest spot, /)
    expect(wayOut.limitBecause).toMatch(/against 140 arriving at the peak/)
    expect(wayOut.limitBecause).not.toMatch(/the same way/)
  }, 60000)

  it('a comfortable crowd still reads "Nothing is short here"', () => {
    const plan = planOf(place([west('both')]), 1000)
    expect(plan.verdict).toBe('safe')
    expect(plan.limitBecause).toMatch(/^Nothing is short here: entrance 1 is 3 m wide/)
  }, 60000)
})
