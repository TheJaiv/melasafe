import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple, pushkarTemple, kartikPurnimaMorning } from '../shared/examples'
import type { Layout, LayoutElement, RoadNetwork, RoadSegment, Scenario } from '../shared/types'
import { ambulanceTrip, roadsNearVenue } from './ambulance'
import { runSimulation } from './engine'
import { mulberry32 } from './rng'
import { createTraffic, FREE_SPEED, SLOW_SPEED, stepTraffic, trafficIdle } from './traffic'

const target: LayoutElement = { id: 't', kind: 'target', points: [{ x: 590, y: -5 }, { x: 600, y: -5 }, { x: 600, y: 5 }, { x: 590, y: 5 }] }

/** A road east from x = 0 in `n` pieces of 200 m, edge nodes at both ends; the venue is at its far end. */
function straight(n = 3, over: Partial<RoadSegment> = {}): RoadNetwork {
  return {
    nodes: Array.from({ length: n + 1 }, (_, i) => ({ id: `n${i}`, p: { x: i * 200, y: 0 }, ...((i === 0 || i === n) && { edge: true }) })),
    segments: Array.from({ length: n }, (_, i) => ({
      id: `r${i + 1}`,
      from: `n${i}`,
      to: `n${i + 1}`,
      points: [{ x: i * 200, y: 0 }, { x: (i + 1) * 200, y: 0 }],
      lanes: 2,
      oneway: false,
      kind: 'primary' as const,
      ...over,
    })),
  }
}

const layoutOf = (roads: RoadNetwork, elements: LayoutElement[] = [target]): Layout => ({
  version: 1,
  name: 'test',
  origin: { lat: 0, lng: 0 },
  walkArea: { min: { x: 500, y: -50 }, max: { x: 700, y: 50 } },
  elements,
  roads,
})

describe('ambulanceTrip', () => {
  const layout = layoutOf(straight())

  it('takes the free-flow time when every road is clear', () => {
    const trip = ambulanceTrip(layout, {}, 0)!
    expect(trip.fromNodeId).toBe('n0')
    expect(trip.minutes).toBeCloseTo(600 / FREE_SPEED / 60, 1)
    expect(trip.freeFlowMinutes).toBe(trip.minutes)
  })

  it('takes longer at the peak than at free flow, and says when it set off', () => {
    const trip = ambulanceTrip(layout, { r2: 0.95 }, 42)!
    expect(trip.atMin).toBe(42)
    expect(trip.minutes!).toBeGreaterThan(trip.freeFlowMinutes!)
    // 200 m of the 600 m at the slow speed.
    expect(trip.minutes!).toBeCloseTo((400 / FREE_SPEED + 200 / SLOW_SPEED) / 60, 1)
  })

  it('stays at free speed on an emergency route, whatever the load', () => {
    const trip = ambulanceTrip(layout, { r2: 0.95 }, 0, { emergency: new Set(['r2']) })!
    expect(trip.minutes).toBe(trip.freeFlowMinutes)
  })

  it('has no path when every road to the venue is closed', () => {
    const trip = ambulanceTrip(layout, {}, 0, { closed: new Set(['r2']) })!
    expect(trip.minutes).toBeNull()
    expect(trip.freeFlowMinutes).toBeNull()
  })

  it('starts on the biggest road and goes round a closure by a longer way', () => {
    const roads = straight(3)
    roads.nodes.push({ id: 'side', p: { x: 100, y: 400 }, edge: true })
    roads.segments.push(
      { id: 'detour1', from: 'n1', to: 'side', points: [{ x: 200, y: 0 }, { x: 100, y: 400 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'detour2', from: 'side', to: 'n3', points: [{ x: 100, y: 400 }, { x: 600, y: 0 }], lanes: 1, oneway: false, kind: 'residential' },
    )
    const open = ambulanceTrip(layoutOf(roads), {}, 0)!
    const closed = ambulanceTrip(layoutOf(roads), {}, 0, { closed: new Set(['r2']) })!
    expect(open.fromNodeId).toBe('n0') // primary beats residential
    expect(closed.minutes!).toBeGreaterThan(open.minutes!)
  })

  it('returns nothing for a layout with no roads', () => {
    expect(ambulanceTrip(layoutOf({ nodes: [], segments: [] }), {}, 0)).toBeNull()
  })
})

describe('roadsNearVenue', () => {
  it('keeps roads within 300 m of the venue and drops the rest', () => {
    const near = roadsNearVenue(layoutOf(straight(6)))
    expect(near.has('r3')).toBe(true)
    expect(near.has('r1')).toBe(false)
  })
})

describe('the engine reports the ambulance', () => {
  const FAST = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true }
  it('sends it at the busiest minute in the example temple, even in a fast run', () => {
    const { ambulance } = runSimulation(exampleTemple, exampleEveningRush, FAST)
    expect(ambulance).toBeDefined()
    expect(ambulance!.minutes).not.toBeNull()
    expect(ambulance!.minutes!).toBeGreaterThanOrEqual(ambulance!.freeFlowMinutes!)
    expect(ambulance!.atMin).toBeGreaterThanOrEqual(0)
  }, 60_000)

  it('is slower at the Pushkar peak than on a free road', () => {
    const { ambulance } = runSimulation(pushkarTemple, kartikPurnimaMorning, FAST)
    expect(ambulance?.minutes).not.toBeNull()
    expect(ambulance!.minutes!).toBeGreaterThanOrEqual(ambulance!.freeFlowMinutes!)
  }, 120_000)
})

describe('through traffic', () => {
  const sc = (over: Partial<Scenario> = {}): Scenario => ({
    name: 't', mode: 'normal', walkers: 0, cars: 0, twoWheelers: 0, peoplePerCar: 3, arrivalStartMin: 0, arrivalEndMin: 1, durationMin: 10, seed: 3, throughTrafficPerHour: 120, ...over,
  })
  const drive = (scenario: Scenario, blocked = new Set<string>(), seconds = 900) => {
    const roads = straight(3)
    const traffic = createTraffic(roads, layoutOf(roads), scenario, mulberry32(scenario.seed))
    for (let t = 0; t < seconds; t += 0.5) stepTraffic(traffic, 0.5, blocked)
    return traffic
  }

  it('drives through an empty network with almost no delay and leaves', () => {
    const traffic = drive(sc())
    expect(traffic.throughStarted).toBe(20)
    expect(trafficIdle(traffic)).toBe(true)
    expect(traffic.throughDelaySec / traffic.throughStarted / 60).toBeLessThan(0.1)
    expect(traffic.peopleIn).toBe(0)
  })

  it('queues up on a jammed one', () => {
    const traffic = drive(sc(), new Set(['r2']), 600)
    expect(traffic.throughDelaySec / traffic.throughStarted / 60).toBeGreaterThan(3)
    expect(trafficIdle(traffic)).toBe(false)
  })

  it('does nothing when there is no through traffic, and reports its delay only when there is some', () => {
    expect(drive(sc({ throughTrafficPerHour: 0 })).throughStarted).toBe(0)
    const FAST = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true }
    expect(runSimulation(exampleTemple, exampleEveningRush, FAST).metrics.throughDelayMin).toBeUndefined()
    expect(runSimulation(exampleTemple, { ...exampleEveningRush, throughTrafficPerHour: 600 }, FAST).metrics.throughDelayMin).toBeGreaterThanOrEqual(0)
  }, 60_000)

  it('is the same twice', () => {
    const a = drive(sc())
    const b = drive(sc())
    expect(a.throughDelaySec).toBe(b.throughDelaySec)
  })
})
