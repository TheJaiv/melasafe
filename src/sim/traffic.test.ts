import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import type { Layout, LayoutElement, RoadNetwork, RoadSegment, Scenario } from '../shared/types'
import { generateVenue } from './generate'
import { parseOverpass } from './osm'
import { mulberry32 } from './rng'
import { carPositions, carsState, createTraffic, FREE_SPEED, lotReports, roadLoad, stepTraffic, type Traffic, type Unload } from './traffic'

const NONE = new Set<string>()

/** A road running east from x = 0, split at each of `ends` into r1, r2, ... */
function road(ends: number[], opts: Partial<RoadSegment> = {}): RoadNetwork {
  const xs = [0, ...ends]
  return {
    nodes: xs.map((x, i) => ({ id: `n${i}`, p: { x, y: 0 }, ...(i === 0 && { edge: true }) })),
    segments: ends.map((x, i) => ({
      id: `r${i + 1}`,
      from: `n${i}`,
      to: `n${i + 1}`,
      points: [{ x: xs[i], y: 0 }, { x, y: 0 }],
      lanes: 1,
      oneway: true,
      kind: 'residential' as const,
      ...opts,
    })),
  }
}

const dropoff = (x: number): LayoutElement => ({ id: `d${x}`, kind: 'dropoff', points: [{ x, y: 5 }] })
const lot = (id: string, x: number, capacity: number): LayoutElement => ({
  id,
  kind: 'parking',
  capacity,
  points: [{ x: x - 2, y: 4 }, { x: x + 2, y: 4 }, { x: x + 2, y: 8 }, { x: x - 2, y: 8 }],
})

function layout(elements: LayoutElement[], roads: RoadNetwork): Layout {
  return { version: 1, name: 'test', origin: { lat: 0, lng: 0 }, walkArea: { min: { x: 0, y: 0 }, max: { x: 50, y: 50 } }, elements, roads }
}

function scenario(cars: number, over: Partial<Scenario> = {}): Scenario {
  return { name: 'test', mode: 'normal', walkers: 0, cars, twoWheelers: 0, peoplePerCar: 3, arrivalStartMin: 0, arrivalEndMin: 1, durationMin: 10, seed: 1, ...over }
}

function start(elements: LayoutElement[], roads: RoadNetwork, sc: Scenario): Traffic {
  return createTraffic(roads, layout(elements, roads), sc, mulberry32(sc.seed))
}

function run(traffic: Traffic, seconds: number, blocked = NONE): Unload[] {
  const unloads: Unload[] = []
  for (let t = 0; t < seconds; t += 0.5) unloads.push(...stepTraffic(traffic, 0.5, blocked).unloads)
  return unloads
}

const people = (unloads: Unload[]) => unloads.reduce((sum, u) => sum + u.people, 0)

describe('stepTraffic', () => {
  it('spills a queue into the road before when the end is blocked', () => {
    const traffic = start([dropoff(280)], road([100, 200, 300]), scenario(50))
    run(traffic, 180, new Set(['r3']))
    const load = roadLoad(traffic)
    expect(load.r3).toBe(0)
    expect(load.r2).toBeGreaterThan(0.9) // 100 m holds 14 cars
    expect(load.r2).toBeLessThanOrEqual(1)
    expect(load.r1).toBeGreaterThan(0.9)
    expect(carsState(traffic).jamLengthM).toBeCloseTo(200, 0)
  })

  it('clears the queue when the road opens again', () => {
    const traffic = start([lot('p', 280, 100)], road([100, 200, 300]), scenario(50))
    run(traffic, 180, new Set(['r3']))
    run(traffic, 600)
    expect(roadLoad(traffic)).toEqual({ r1: 0, r2: 0, r3: 0 })
    expect(carsState(traffic).jamLengthM).toBe(0)
  })

  it('sends cars on to the next lot when one is full', () => {
    const traffic = start([lot('near', 50, 4), lot('far', 250, 100)], road([100, 200, 300]), scenario(10))
    const unloads = run(traffic, 300)
    expect(unloads.filter((u) => u.at.x === 50)).toHaveLength(4)
    expect(unloads.filter((u) => u.at.x === 250)).toHaveLength(6)
  })

  it('moves a car along an empty road at the free speed', () => {
    const traffic = start([lot('p', 900, 5)], road([1000]), scenario(1, { arrivalEndMin: 0 }))
    run(traffic, 20)
    const [x] = carPositions(traffic)
    expect(x / 20).toBeCloseTo(FREE_SPEED, 0)
    expect(carsState(traffic).avgDelayMin).toBeCloseTo(0, 1)
  })

  it('lets everyone out once, wherever they stop', () => {
    const traffic = start([dropoff(150), lot('p', 250, 100)], road([100, 200, 300], { oneway: false }), scenario(40, { twoWheelers: 10 }))
    const unloads = run(traffic, 3000)
    expect(people(unloads)).toBe(40 * 3 + 10 * 2)
    expect(carPositions(traffic)).toHaveLength(0) // all parked, or dropped off and gone
  })

  it('holds up the cars behind while one unloads', () => {
    const twoCars = scenario(2, { arrivalEndMin: 0 })
    const atDropoff = start([dropoff(50)], road([100], { oneway: false }), twoCars)
    const unloadTimes: number[] = []
    for (let t = 0; t < 120; t += 0.5) if (stepTraffic(atDropoff, 0.5, NONE).unloads.length > 0) unloadTimes.push(t)
    expect(unloadTimes).toHaveLength(2)
    expect(unloadTimes[1] - unloadTimes[0]).toBeGreaterThanOrEqual(30)
  })

  it('measures a queue from a drop-off halfway along a road back into the road before', () => {
    const traffic = start([dropoff(150)], road([100, 200]), scenario(40))
    run(traffic, 180)
    const { jamLengthM } = carsState(traffic)
    expect(jamLengthM).toBeGreaterThan(130) // 50 m to the drop-off, and most of the 100 m before
    expect(jamLengthM).toBeLessThanOrEqual(150)
  })

  it('counts a two-wheeler as 0.3 of a car', () => {
    const traffic = start([lot('p', 900, 5)], road([1000]), scenario(0, { twoWheelers: 10, arrivalEndMin: 0 }))
    run(traffic, 30)
    expect(roadLoad(traffic).r1).toBeCloseTo((10 * 0.3) / (1000 / 7), 5)
  })

  it('runs with no cars, no roads, or no way to the stop', () => {
    const noCars = start([dropoff(50)], road([100]), scenario(0))
    expect(run(noCars, 60)).toEqual([])
    expect(carsState(noCars)).toEqual({ jamLengthM: 0, avgDelayMin: 0 })

    const noRoads = start([dropoff(50)], { nodes: [], segments: [] }, scenario(5))
    expect(run(noRoads, 120)).toEqual([])
    expect(noRoads.stranded).toBe(5)
  })

  it('does not drive the wrong way down a one-way road', () => {
    const oneway = road([100, 200])
    oneway.nodes = oneway.nodes.map((n) => ({ ...n, edge: n.id === 'n2' })) // the only way in is against the traffic
    const traffic = start([dropoff(50)], oneway, scenario(3))
    run(traffic, 120)
    expect(traffic.stranded).toBe(3)
    expect(carPositions(traffic)).toHaveLength(0)
  })

  it('stops at the gate when the layout has no drop-off or parking', () => {
    const gate: LayoutElement = { id: 'g', kind: 'gate', points: [{ x: 48, y: 10 }, { x: 52, y: 10 }] }
    const unloads = run(start([gate], road([100]), scenario(2)), 300)
    expect(unloads.map((u) => u.at)).toEqual([{ x: 50, y: 10 }, { x: 50, y: 10 }])
  })

  it('gives the same run for the same seed', () => {
    const positions = () => {
      const traffic = createTraffic(exampleTemple.roads, exampleTemple, exampleEveningRush, mulberry32(42))
      run(traffic, 1800)
      return carPositions(traffic)
    }
    expect(positions()).toEqual(positions())
  })

  it('jams Temple Road in the example rush, and lets everyone out in the end', () => {
    const traffic = createTraffic(exampleTemple.roads, exampleTemple, exampleEveningRush, mulberry32(42))
    let jam = 0
    let out = 0
    for (let t = 0; t < 4 * 3600; t += 0.5) {
      out += people(stepTraffic(traffic, 0.5, NONE).unloads)
      if (t < 5400 && t % 10 === 0) jam = Math.max(jam, carsState(traffic).jamLengthM)
    }
    expect(jam).toBeGreaterThan(200)
    expect(out).toBe(300 * 3 + 400 * 2)
  })

  it.each([0.5, 2])('flows freely on real roads, which have a junction every few metres (dt %s)', (dt) => {
    // A street of 8 m pieces with a side lane at each junction, cut at 300 m.
    const deg = (m: number) => m / 111_320
    const spots = Array.from({ length: 50 }, (_, i) => i)
    const roads = parseOverpass({
      elements: [
        ...spots.map((i) => ({ type: 'node', id: i, lat: 0, lon: deg(i * 8) })),
        ...spots.map((i) => ({ type: 'node', id: 100 + i, lat: deg(6), lon: deg(i * 8) })),
        { type: 'way', id: 1, nodes: spots, tags: { highway: 'residential' } },
        ...spots.map((i) => ({ type: 'way', id: 100 + i, nodes: [i, 100 + i], tags: { highway: 'service' } })),
      ],
    }, { lat: 0, lng: 0 }, 300)
    const street = Object.keys(roadLoad(start([lot('p', 0, 100)], roads, scenario(0))))
    expect(street.length).toBeGreaterThan(60)

    const traffic = start([lot('p', 4, 100)], roads, scenario(10, { arrivalEndMin: 3 }))
    let out = 0
    let jam = 0
    let worst = 0
    for (let t = 0; t < 300; t += dt) {
      out += people(stepTraffic(traffic, dt, NONE).unloads)
      jam = Math.max(jam, carsState(traffic).jamLengthM)
      worst = Math.max(worst, ...Object.values(roadLoad(traffic)))
    }
    expect(out).toBe(10 * 3)
    expect(jam).toBe(0)
    expect(worst).toBeLessThan(0.5)
    expect(carsState(traffic).avgDelayMin).toBeLessThan(0.1)
  })

  it('still sees a jam on short road pieces', () => {
    const ends = Array.from({ length: 30 }, (_, i) => (i + 1) * 8)
    const traffic = start([dropoff(236)], road(ends), scenario(60))
    run(traffic, 180, new Set(['r30']))
    expect(carsState(traffic).jamLengthM).toBeGreaterThan(150)
    expect(roadLoad(traffic).r20).toBeGreaterThan(0.8)
  })

  it.each(['single-road', 'crossroads', 'grid'] as const)('gets everyone to a generated venue: %s', (roadPattern) => {
    const venue = generateVenue({ template: 'mela-ground', gates: 2, gateWidthM: 4, stalls: 8, roadPattern, parkingLots: 1 }, 3)
    const traffic = createTraffic(venue.roads, venue, scenario(20, { twoWheelers: 20, arrivalEndMin: 5 }), mulberry32(2))
    expect(people(run(traffic, 1500))).toBe(20 * 3 + 20 * 2)
  })
})

describe('lotReports (A15)', () => {
  it('reports a full lot and the cars that found no space', () => {
    const traffic = start([lot('p', 150, 10)], road([100, 200]), scenario(30))
    run(traffic, 400)
    const [report] = lotReports(traffic)
    expect(report.lotId).toBe('p')
    expect(report.carsParked).toBe(10)
    expect(report.fullAtSec).toBeGreaterThan(0)
    expect(traffic.overflowCars).toBeGreaterThan(0)
  })

  it('reports no overflow and no full time for a lot with room', () => {
    const traffic = start([lot('p', 150, 100)], road([100, 200]), scenario(20))
    run(traffic, 400)
    expect(lotReports(traffic)).toEqual([{ lotId: 'p', carsParked: 20 }])
    expect(traffic.overflowCars).toBe(0)
  })

  it('does not count cars that wanted a drop-off as overflow', () => {
    const traffic = start([dropoff(150), lot('p', 150, 0)], road([100, 200]), scenario(20))
    run(traffic, 400)
    // Only the cars that wanted to park (40%, about 8) can overflow.
    expect(traffic.overflowCars).toBeLessThan(20)
    expect(traffic.overflowCars).toBeGreaterThan(0)
  })

  it('fills the nearer lot first; the farther one only gets cars once it is full', () => {
    const traffic = start([lot('near', 50, 4), lot('far', 250, 100)], road([100, 200, 300]), scenario(10))
    let farFirstSec: number | undefined
    for (let t = 0; t < 300; t += 0.5) {
      stepTraffic(traffic, 0.5, NONE)
      const far = lotReports(traffic).find((l) => l.lotId === 'far')!
      if (far.carsParked > 0 && farFirstSec === undefined) farFirstSec = traffic.tSec
    }
    const [near, far] = lotReports(traffic)
    expect(near.carsParked).toBe(4)
    expect(far.carsParked).toBe(6)
    expect(near.fullAtSec).toBeDefined()
    expect(farFirstSec).toBeGreaterThanOrEqual(near.fullAtSec!)
    expect(far.fullAtSec).toBeUndefined()
    expect(traffic.overflowCars).toBe(0)
  })
})
