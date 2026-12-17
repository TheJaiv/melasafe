import { describe, expect, it } from 'vitest'
import type { Frame, Layout, LayoutElement, Scenario, SimResult } from '../shared/types'
import { alertIds, checkAlerts, crowdAlerts } from './alerts'
import type { VisitorSummary } from './visitor'

const gate = (id: string, x: number, more: Partial<LayoutElement> = {}): LayoutElement => ({ id, kind: 'gate', role: 'both', label: id, points: [{ x: x - 2, y: 0 }, { x: x + 2, y: 0 }], ...more })
const lot: LayoutElement = { id: 'lot', kind: 'parking', label: 'Mela ground', capacity: 50, points: [{ x: 0, y: -40 }, { x: 10, y: -40 }, { x: 10, y: -30 }] }
const layout = (elements: LayoutElement[]): Layout => ({
  version: 1,
  name: 'Ground',
  origin: { lat: 26, lng: 74 },
  walkArea: { min: { x: -60, y: -60 }, max: { x: 60, y: 60 } },
  elements,
  roads: { nodes: [], segments: [] },
})
const scenario: Scenario = { name: 'Aarti', mode: 'normal', walkers: 100, cars: 0, twoWheelers: 0, peoplePerCar: 3, arrivalStartMin: 0, arrivalEndMin: 60, durationMin: 60, seed: 1 }
const summary: VisitorSummary = { endMin: 60, levels: [0, 0, 0, 2, 2, 0], busy: { fromMin: 32, toMin: 41, crush: true }, quiet: [{ fromMin: 0, toMin: 10 }, { fromMin: 50, toMin: 60 }], waysIn: [], parking: [], carsWithoutSpace: 0, posts: [] }

/** Ten minutes with a packed spot at each x. */
const run = (xs: number[], more: Partial<SimResult> = {}): SimResult => ({
  metrics: { peakDensity: 6, peakDensityAt: { x: 0, y: 0 }, peakDensityAtSec: 0, minutesAboveDanger: 5, maxJamLengthM: 0, avgCarDelayMin: 0, timeToClearMin: 60 },
  frames: Array.from({ length: 61 }, (_, k): Frame => ({ tSec: k * 10, people: Float32Array.from(xs.flatMap((x) => [x, 1])), cars: new Float32Array(), peopleDensity: Float32Array.from(xs.map(() => 6)), roadLoad: {} })),
  ...more,
})

describe('crowdAlerts (A44)', () => {
  it('names the packed gate, holds people at the parking and keeps them there when there is one gate', () => {
    const [card, ...rest] = crowdAlerts(layout([gate('gate-steps', 0), lot]), scenario, run([0]), summary)
    expect(rest).toEqual([])
    expect(card).toEqual({ id: 'gate-steps', name: 'gate-steps', at: { x: 0, y: 0 }, busy: { fromMin: 32, toMin: 41 }, comeAfterMin: 50, hold: 'Mela ground', check: 'notChecked' })
  })

  it('sends people to the widest other gate in, and out by the nearest other gate', () => {
    const l = layout([gate('a', -30), gate('narrow', -15, { width: 1 }), gate('wide', 30, { width: 8 }), gate('in', 45, { role: 'entry' })])
    const [card] = crowdAlerts(l, scenario, run([-30]), summary)
    expect(card).toMatchObject({ id: 'a', use: 'wide', leave: 'narrow' })
  })

  it('tells people to stay where the only other gates let nobody out, and never names a packed gate', () => {
    const l = layout([gate('a', -30, { role: 'entry' }), gate('b', 30, { role: 'entry' }), lot])
    const cards = crowdAlerts(l, scenario, run([-30, 30]), summary)
    expect(cards.map((c) => [c.id, c.use, c.hold, c.leave])).toEqual([['a', undefined, 'Mela ground', undefined], ['b', undefined, 'Mela ground', undefined]])
  })

  it('keeps at most 3 gates, adds "full", and promises no time when the crowd lasts', () => {
    const l = layout([gate('a', -45), gate('b', -15), gate('c', 15), gate('d', 45), { id: 't', kind: 'target', label: 'Hall', points: [{ x: 0, y: 20 }, { x: 9, y: 20 }, { x: 9, y: 29 }] }])
    const cards = crowdAlerts(l, scenario, run([-45, -15, 15, 45], { full: [{ label: 'Hall', capacity: 10, atMin: 40, outside: 3 }] }), { ...summary, quiet: [] })
    expect(cards.map((c) => c.id)).toEqual(['a', 'b', 'c', 'full'])
    expect(cards.every((c) => c.comeAfterMin === undefined)).toBe(true)
  })

  it('gives nothing when nowhere gets packed or everyone is leaving', () => {
    expect(crowdAlerts(layout([gate('g', 0)]), scenario, run([]), summary)).toEqual([])
    expect(crowdAlerts(layout([gate('g', 0)]), { ...scenario, mode: 'exit-all' }, run([0]), summary)).toEqual([])
  })

  it('makes ids the alert server takes, unique and never a fixed id', () => {
    const ids = [...alertIds(layout([gate('Gate_North (main) entrance for everyone', 0), gate('Gate North Main Entrance For Everyone', 5), gate('full', 9), gate('__', 12)])).values()]
    expect(new Set(ids).size).toBe(4)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,24}$/)
    expect(ids).not.toContain('full')
  })
})

// A walled hall with a wide door on the south and another on the north, and many people arriving from the south.
const hall = (north: number): Layout => {
  const wall = (id: string, ax: number, ay: number, bx: number, by: number): LayoutElement => ({ id, kind: 'wall', points: [{ x: ax, y: ay }, { x: bx, y: by }] })
  const w = north / 2
  return layout([
    wall('w1', -12, -12, -12, 12),
    wall('w2', 12, -12, 12, 12),
    wall('s1', -12, -12, -4, -12),
    wall('s2', 4, -12, 12, -12),
    wall('n1', -12, 12, -w, 12),
    wall('n2', w, 12, 12, 12),
    { id: 'south', kind: 'gate', role: 'both', label: 'South door', points: [{ x: -4, y: -12 }, { x: 4, y: -12 }] },
    { id: 'north', kind: 'gate', role: 'both', label: 'North door', points: [{ x: -w, y: 12 }, { x: w, y: 12 }] },
    { id: 'from', kind: 'spawn', points: [{ x: 0, y: -40 }] },
    { id: 'hall', kind: 'target', points: [{ x: -8, y: -4 }, { x: 8, y: -4 }, { x: 8, y: 8 }, { x: -8, y: 8 }] },
  ])
}
const rush: Scenario = { ...scenario, walkers: 400, arrivalEndMin: 4, durationMin: 12 }

describe('checkAlerts (A44)', () => {
  const card = { id: 'south', name: 'South door', at: { x: 0, y: -12 }, use: 'North door', check: 'notChecked' as const }

  it('passes a diversion to a door that can take everyone', () => {
    const [out] = checkAlerts(hall(10), rush, [card])
    expect(out.check).not.toBe('newCrush')
    expect(out.check).not.toBe('notChecked')
    expect(out.crush).toHaveLength(2)
  }, 60_000)

  it('refuses a diversion that packs a very narrow door', () => {
    const [out] = checkAlerts(hall(1), rush, [card])
    expect(out.check).toBe('newCrush')
    expect(out.newAt).toBe('North door')
  }, 60_000)

  it('still tries holding people when the safe number is faster than they arrive', () => {
    const [out] = checkAlerts(hall(10), rush, [{ ...card, use: undefined, hold: 'the lawn' }], 100_000)
    expect(out.check).not.toBe('notChecked')
  })
  it('leaves the "full" card and a card for another layout unchecked', () => {
    const cards = [{ id: 'full', name: '', at: { x: 0, y: 0 }, hold: '', check: 'notChecked' as const }, { ...card, id: 'gone' }]
    expect(checkAlerts(hall(10), rush, cards)).toEqual(cards)
  })
})
