import { describe, expect, it } from 'vitest'
import type { EventPlan, Frame, Layout, LayoutElement, PlanPost, Scenario, SimResult } from '../shared/types'
import { CROSSING_DUTY } from './barricades'
import { visitorSummary } from './visitor'

const gate = (id: string, x: number): LayoutElement => ({ id, kind: 'gate', role: 'both', label: id, points: [{ x: x - 2, y: 0 }, { x: x + 2, y: 0 }] })
const layout = (elements: LayoutElement[]): Layout => ({
  version: 1,
  name: 'Ground',
  origin: { lat: 26, lng: 74 },
  walkArea: { min: { x: -150, y: -150 }, max: { x: 150, y: 150 } },
  elements,
  roads: { nodes: [], segments: [] },
})
const scenario: Scenario = { name: 'Aarti', mode: 'normal', walkers: 100, cars: 0, twoWheelers: 0, peoplePerCar: 3, arrivalStartMin: 0, arrivalEndMin: 60, durationMin: 60, seed: 1 }
const post = (id: string, x: number, duty = 'Keep the gate clear'): PlanPost => ({ id, p: { x, y: 0 }, people: 2, duty })
const planOf = (part: Partial<EventPlan> = {}): EventPlan =>
  ({ verdict: 'safe', expectedPeople: 100, safeLimit: null, parking: [], overflowCars: 0, signs: [], barricades: [], posts: [], timeline: [], ...part })

/** An hour of frames, 10 seconds apart, with who stands where in each minute: [x, density]. */
const run = (at: (min: number) => [number, number][], more: Partial<SimResult> = {}): SimResult => ({
  metrics: { peakDensity: 0, peakDensityAt: { x: 0, y: 0 }, peakDensityAtSec: 0, minutesAboveDanger: 0, maxJamLengthM: 0, avgCarDelayMin: 0, timeToClearMin: 60 },
  frames: Array.from({ length: 361 }, (_, k): Frame => {
    const who = at((k * 10) / 60)
    return { tSec: k * 10, people: Float32Array.from(who.flatMap(([x]) => [x, 0])), cars: new Float32Array(), peopleDensity: Float32Array.from(who.map(([, d]) => d)), roadLoad: {} }
  }),
  ...more,
})
const crush = { atMin: 32, untilMin: 41, text: 'Crush risk near the gate: pause entry and let people in in batches' }

describe('visitorSummary (A43)', () => {
  it('gives nothing for a run without frames, never a comfortable one', () => {
    expect(visitorSummary(layout([gate('g', 0)]), scenario, { ...run(() => []), frames: [] }, planOf())).toBeNull()
  })

  it('says how crowded each 10 minutes is, and the busy window of the result page', () => {
    const s = visitorSummary(layout([gate('g', 0)]), scenario, run((m) => [[0, m >= 32 && m <= 41 ? 6 : 1]]), planOf({ timeline: [crush] }))!
    expect(s.levels).toEqual([0, 0, 0, 2, 2, 0])
    expect(s.busy).toEqual({ fromMin: 32, toMin: 41, crush: true })
    expect(s.endMin).toBe(60)
    // 20 minutes clear before the crowd, and after the last crowded 10 minutes.
    expect(s.quiet).toEqual([{ fromMin: 0, toMin: 10 }, { fromMin: 50, toMin: 60 }])
  })

  it('leaves out a few seconds of three people pressed together, but never a moment of crush', () => {
    const at = (density: number) => visitorSummary(layout([gate('g', 0)]), scenario, run((m) => [[0, m >= 25 && m < 25.5 ? density : 1]]), planOf())!
    expect(at(3.2).levels).toEqual([0, 0, 0, 0, 0, 0])
    expect(at(3.2).quiet).toEqual([{ fromMin: 0, toMin: 60 }])
    expect(at(5).levels).toEqual([0, 0, 2, 0, 0, 0])
  })

  it('promises no quiet time after a crowd that lasts to the end, nor once the place is full', () => {
    const late = visitorSummary(layout([gate('g', 0)]), scenario, run((m) => [[0, m >= 45 ? 6 : 1]]), planOf({ timeline: [{ ...crush, atMin: 45, untilMin: 60 }] }))!
    expect(late.quiet).toEqual([{ fromMin: 0, toMin: 20 }])
    const full = run((m) => [[0, m >= 32 && m <= 41 ? 6 : 1]], { full: [{ capacity: 50, atMin: 42.4, outside: 10 }] })
    const s = visitorSummary(layout([gate('g', 0)]), scenario, full, planOf({ timeline: [crush] }))!
    expect(s.fullAtMin).toBe(42)
    expect(s.quiet).toEqual([{ fromMin: 0, toMin: 10 }])
  })

  it('gives each way in its part of the people and its busiest 10 minutes', () => {
    const r = run((m) => (m >= 20 && m < 30 ? [[100, 1], [102, 1]] : [[100, 1], ...(m >= 50 ? ([[0, 1], [1, 1]] as [number, number][]) : [])]), {
      gateEntries: { people: 100, byGate: { a: 30, b: 120 } }, // steps in, so more than the people
    })
    const s = visitorSummary(layout([gate('a', 0), gate('b', 100), { ...gate('out', -100), role: 'exit' }]), scenario, r, planOf())!
    expect(s.waysIn).toEqual([
      { name: 'a', at: { x: 0, y: 0 }, share: 0.2, busiest: { fromMin: 50, toMin: 60 } },
      { name: 'b', at: { x: 100, y: 0 }, share: 0.8, busiest: { fromMin: 20, toMin: 30 } },
    ])
  })

  it('claims no part where the run does not say, and takes the arrival points when there is no gate', () => {
    expect(visitorSummary(layout([gate('a', 0), gate('b', 100)]), scenario, run(() => []), planOf())!.waysIn.map((w) => w.share)).toEqual([undefined, undefined])
    const open = layout([{ id: 's', kind: 'spawn', points: [{ x: 5, y: 5 }], label: 'Way in 1' }])
    expect(visitorSummary(open, scenario, run(() => []), planOf())!.waysIn).toEqual([{ name: 'Way in 1', at: { x: 5, y: 5 } }])
  })

  it('says when parking fills, how many cars find no space, and when volunteers are there', () => {
    const lot: LayoutElement = { id: 'p', kind: 'parking', capacity: 40, label: 'Parking A', points: [{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 20, y: 20 }, { x: 10, y: 20 }] }
    const plan = planOf({
      overflowCars: 12,
      parking: [{ lotId: 'p', label: 'Parking A', capacity: 40, carsParked: 40, fullAtMin: 19.8, fillOrder: 1 }],
      timeline: [{ atMin: 19.8, text: 'Parking A full' }, crush],
      posts: [post('V1', 0, 'Direct cars; when full, close it and turn cars away politely (about 8 cars a minute at the peak; one person per 8 a minute is our rule of thumb)')],
    })
    const s = visitorSummary(layout([gate('g', 0), lot]), scenario, run(() => []), plan)!
    expect(s.parking).toEqual([{ name: 'Parking A', at: { x: 15, y: 15 }, capacity: 40, fullAtMin: 20 }])
    expect(s.carsWithoutSpace).toBe(12)
    expect(s.postsTime).toEqual({ fromMin: 20, toMin: 60 }) // 60: the last people are due then (A41)
    expect(s.posts[0].duty).toBe('Direct cars; when full, close it and turn cars away politely')
  })

  it('sends lost people to the nearest post to the busiest way in, but not into the crowd or the road', () => {
    const posts = [post('V1', 0), post('V2', 30, CROSSING_DUTY), post('V3', 40), post('V4', 90)]
    const meet = (at: (min: number) => [number, number][]) => visitorSummary(layout([gate('g', 0)]), scenario, run(at), planOf({ posts }))!.meetAt
    expect(meet(() => [[0, 1]])).toBe('V1')
    expect(meet(() => [[0, 6]])).toBe('V3')
  })
})
