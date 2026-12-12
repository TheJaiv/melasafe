import { describe, expect, it } from 'vitest'
import cached from '../../public/venues/pushkar.roads.json'
import { kartikPurnimaMorning } from '../shared/examples'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { RoadNetwork, SimResult } from '../shared/types'
import { exampleWithRoads, parseRoads } from './exampleVenue'
import { mainEntry, mockTrafficPlan, shortestPath, venuePoint } from './trafficPlanFixture'
import { ambulanceLine, arrivalSlots, roadNames, slotMessage, trafficAdvisory, trafficRows } from './trafficText'

const pushkar = exampleWithRoads(parseRoads(cached))
const result = {
  metrics: { peakDensity: 8, peakDensityAt: { x: 0, y: 0 }, peakDensityAtSec: 3000, minutesAboveDanger: 99, maxJamLengthM: 1236, avgCarDelayMin: 17.5, timeToClearMin: 150 },
  frames: [],
} as SimResult

// a --- b --- c, plus a one-way short cut a -> c
const tiny: RoadNetwork = {
  nodes: [
    { id: 'a', p: { x: 0, y: 0 }, edge: true },
    { id: 'b', p: { x: 100, y: 0 } },
    { id: 'c', p: { x: 200, y: 0 } },
  ],
  segments: [
    { id: 'ab', from: 'a', to: 'b', points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], lanes: 1, oneway: false, kind: 'residential', name: 'Ring Road' },
    { id: 'bc', from: 'b', to: 'c', points: [{ x: 100, y: 0 }, { x: 200, y: 0 }], lanes: 1, oneway: false, kind: 'residential' },
    { id: 'ca', from: 'c', to: 'a', points: [{ x: 200, y: 0 }, { x: 100, y: 10 }, { x: 0, y: 0 }], lanes: 1, oneway: true, kind: 'service' },
  ],
}

describe('mock traffic plan', () => {
  it('finds shortest drives and keeps to one-way streets', () => {
    expect(shortestPath(tiny, 'a', 'c')).toEqual(['ab', 'bc'])
    expect(shortestPath(tiny, 'c', 'a', new Set(['bc']))).toEqual(['ca'])
    expect(shortestPath(tiny, 'a', 'c', new Set(['bc']))).toBeNull()
  })

  it('plans Pushkar on its real roads: a route in from the edge, a walking zone by the temple', () => {
    const plan = mockTrafficPlan(pushkar, result)
    expect(plan.emergencyRoute.length).toBeGreaterThan(0)
    const first = pushkar.roads.segments.find((s) => s.id === plan.emergencyRoute[0])!
    const start = mainEntry(pushkar.roads, venuePoint(pushkar))!
    expect([first.from, first.to]).toContain(start)
    expect(pushkar.roads.nodes.find((n) => n.id === start)!.edge).toBe(true)
    // The ambulance's road is never in the walking zone.
    expect(plan.closedSegments.some((id) => plan.emergencyRoute.includes(id))).toBe(false)
    // No effect is claimed.
    expect(plan.after).toEqual(plan.before)
    expect(plan.before.maxJamLengthM).toBe(1236)
  })

  it('works when there are no roads', () => {
    const plan = mockTrafficPlan({ ...shantiVihar, roads: { nodes: [], segments: [] } }, result)
    expect(plan.emergencyRoute).toEqual([])
  })
})

describe('traffic wording', () => {
  it('names roads once and counts unnamed ones', () => {
    expect(roadNames(tiny, ['ab', 'ab', 'bc', 'ca'])).toBe('Ring Road and 2 unnamed lanes')
    expect(roadNames(tiny, ['bc'])).toBe('1 lane with no name on the map')
  })

  it('says what is known about the ambulance, and no more', () => {
    const plan = mockTrafficPlan(pushkar, result)
    expect(ambulanceLine(plan, pushkar.roads, result, kartikPurnimaMorning, true)).toMatch(
      /^Ambulance route: \d+\.\d km, about \d+ min on empty roads\. Its time in the event traffic is not measured yet\.$/,
    )
    const timed = { ...result, ambulance: { fromNodeId: 'x', atMin: 67, minutes: 14, freeFlowMinutes: 4 } }
    const real = { ...plan, before: { ...plan.before, ambulanceMin: 14 }, after: { ...plan.after, ambulanceMin: 4 } }
    expect(ambulanceLine(real, pushkar.roads, timed, { ...kartikPurnimaMorning, startClock: '19:03' }, false)).toBe(
      'Ambulance to the venue at 8:10 PM: 14 min now, 4 min with this plan.',
    )
  })

  it('never shows mock after-numbers', () => {
    const rows = trafficRows(mockTrafficPlan(pushkar, result), true)
    expect(rows.map((r) => r.after)).toEqual(['not worked out yet', 'not worked out yet', 'not worked out yet'])
    expect(rows[0].before).toBe('1,236 m')
  })

  it('writes an advisory from the map’s road names, under 900 characters', () => {
    const plan = mockTrafficPlan(pushkar, result)
    const text = trafficAdvisory(plan, pushkar, kartikPurnimaMorning)
    expect(text.length).toBeLessThanOrEqual(900)
    expect(text).toMatch(/^Traffic advisory, Kartik Purnima morning/)
    expect(text).toMatch(/Keep the ambulance route clear at all times/)
    // Every road name it uses is on the map.
    const names = new Set(pushkar.roads.segments.map((s) => s.name).filter(Boolean))
    for (const m of text.matchAll(/([A-Z][a-z]+(?: [A-Z][a-z]+)* (?:Road|Marg|Highway|Street))/g)) expect([...names].some((nm) => m[1].endsWith(nm!))).toBe(true)
    expect(text).not.toMatch(/unnamed/)
  })
})

describe('arrival slots', () => {
  it('splits the window into half hours and shares out everyone', () => {
    const s = { ...newYearEvening, arrivalStartMin: 0, arrivalEndMin: 120 }
    const slots = arrivalSlots(shantiVihar, s)
    expect(slots).toHaveLength(4)
    expect(slots[0]).toMatchObject({ fromMin: 0, toMin: 30 })
    expect(slots[3].toMin).toBe(120)
    expect(slots.reduce((a, x) => a + x.people, 0)).toBe(400 + 120 * 3 + 80 * 2)
    // Gates and lots in turn.
    expect(new Set(slots.map((x) => x.lotId)).size).toBe(2)
  })

  it('writes one message per slot with clock times, the gate and the parking', () => {
    const slot = arrivalSlots(shantiVihar, newYearEvening)[0]
    const text = slotMessage(slot, shantiVihar, newYearEvening)
    expect(text).toMatch(/please come between 7:00 PM and 7:30 PM/)
    expect(text).toMatch(/Enter by the main gate\./)
    expect(text).toMatch(/park in Parking A/)
    expect(text.length).toBeLessThanOrEqual(300)
  })
})
