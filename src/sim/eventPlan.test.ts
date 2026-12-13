import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import type { Frame, Metrics, SimResult } from '../shared/types'
import { DENSITY_AMBER } from '../shared/types'
import { buildEventPlan, planTimeline } from './eventPlan'
import { expectedPeople } from './safeLimit'
import { simulate } from './index'

const FULL = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: false }
const metrics = (m: Partial<Metrics> = {}): Metrics => ({
  peakDensity: 1,
  peakDensityAt: { x: 0, y: 0 },
  peakDensityAtSec: 0,
  minutesAboveDanger: 0,
  maxJamLengthM: 0,
  avgCarDelayMin: 0,
  timeToClearMin: 30,
  ...m,
})
const run = (m: Partial<Metrics> = {}, extra: Partial<SimResult> = {}): SimResult => ({ metrics: metrics(m), frames: [], ...extra })
const frame = (tSec: number, density: number): Frame => ({
  tSec,
  people: new Float32Array([0, 0]),
  cars: new Float32Array(0),
  peopleDensity: new Float32Array([density]),
  roadLoad: {},
})

describe('buildEventPlan on the example temple', () => {
  const result = simulate(exampleTemple, exampleEveningRush, FULL)
  const plan = buildEventPlan(exampleTemple, exampleEveningRush, result, { safeLimit: 1234 })

  it('has banners, a post at a gate, and the verdict the rule gives', () => {
    expect(plan.signs.length).toBeGreaterThan(0)
    const gates = exampleTemple.elements.filter((e) => e.kind === 'gate')
    const near = (p: { x: number; y: number }, g: (typeof gates)[number]) => Math.hypot(p.x - (g.points[0].x + g.points[1].x) / 2, p.y - (g.points[0].y + g.points[1].y) / 2) <= 10
    expect(plan.posts.some((p) => p.duty.includes('Keep the gate clear') && gates.some((g) => near(p.p, g)))).toBe(true)
    const m = result.metrics
    const expected = m.minutesAboveDanger >= 1 ? 'unsafe' : m.peakDensity >= DENSITY_AMBER || (result.overflowCars ?? 0) > 0 || m.maxJamLengthM >= 200 ? 'tight' : 'safe'
    expect(plan.verdict).toBe(expected)
    expect(plan.expectedPeople).toBe(expectedPeople(exampleEveningRush))
    expect(plan.safeLimit).toBe(1234)
  }, 120_000)

  it('is plain JSON', () => {
    expect(JSON.parse(JSON.stringify(plan))).toEqual(plan)
  })

  it('has a timeline in time order that ends with everyone being in', () => {
    const times = plan.timeline.map((t) => t.atMin)
    expect(times).toEqual([...times].sort((a, b) => a - b))
    expect(plan.timeline.some((t) => t.text.startsWith('Busiest arrivals'))).toBe(true)
    expect(plan.timeline.at(-1)?.text).toBe('Everyone is in')
  })
})

describe('when volunteers must be there', () => {
  const ready = (frames: Frame[]) => planTimeline(exampleTemple, exampleEveningRush, run({}, { frames }), []).filter((t) => /every volunteer in place/.test(t.text))
  it('is before the busiest arrivals, or before the crowd packs if that is earlier', () => {
    const last = ready([frame(0, 1)])
    expect(last).toHaveLength(1)
    expect(last[0].text).toMatch(/^Busiest arrivals/)
    const busiest = last[0].atMin
    const early = ready([frame((busiest - 5) * 60, 6), frame((busiest + 5) * 60, 6)])
    expect(early).toHaveLength(1)
    expect(early[0].text).toMatch(/^Crush risk/)
    expect(early[0].atMin).toBeLessThan(busiest)
  })
})

describe('verdict', () => {
  const verdict = (m: Partial<Metrics>, extra: Partial<SimResult> = {}) => buildEventPlan(exampleTemple, exampleEveningRush, run(m, extra)).verdict
  it('follows the rule', () => {
    expect(verdict({ minutesAboveDanger: 1 })).toBe('unsafe')
    expect(verdict({ minutesAboveDanger: 0.5, peakDensity: 4 })).toBe('tight')
    expect(verdict({ peakDensity: DENSITY_AMBER })).toBe('tight')
    expect(verdict({}, { overflowCars: 3 })).toBe('tight')
    expect(verdict({ maxJamLengthM: 200 })).toBe('tight')
    expect(verdict({ peakDensity: 2.9, maxJamLengthM: 199 })).toBe('safe')
  })
  it('leaves safeLimit null until it is known', () => {
    expect(buildEventPlan(exampleTemple, exampleEveningRush, run()).safeLimit).toBeNull()
  })
})

describe('parking and timeline', () => {
  const lot = exampleTemple.elements.find((e) => e.kind === 'parking')!
  const twoLots = {
    ...exampleTemple,
    elements: [...exampleTemple.elements, { ...lot, id: 'lot-2', label: undefined, points: lot.points.map((p) => ({ x: p.x + 30, y: p.y })) }],
  }
  it('orders lots by who filled first and says where cars go next', () => {
    const [a, b] = twoLots.elements.filter((e) => e.kind === 'parking')
    const result = run({}, { lots: [{ lotId: a.id, carsParked: 40, fullAtSec: 1200 }, { lotId: b.id, carsParked: 90, fullAtSec: 600 }], overflowCars: 12 })
    const plan = buildEventPlan(twoLots, exampleEveningRush, result)
    expect(plan.parking.map((l) => l.lotId)).toEqual([b.id, a.id])
    expect(plan.parking.map((l) => l.fillOrder)).toEqual([1, 2])
    expect(plan.parking[0].fullAtMin).toBe(10)
    expect(plan.overflowCars).toBe(12)
    const full = plan.timeline.filter((t) => t.text.includes(' full: '))
    expect(full[0].atMin).toBe(10)
    expect(full[0].text).toBe(`${plan.parking[0].label} full: send cars to ${plan.parking[1].label}`)
    expect(full[1].text).toBe(`${plan.parking[1].label} full: no parking left, turn cars away`)
  })

  it('gives the crush-risk window, or the crowded one when nobody is at danger', () => {
    const danger = buildEventPlan(exampleTemple, exampleEveningRush, run({}, { frames: [frame(0, 1), frame(120, 5.5), frame(300, 6), frame(600, 2)] }))
    const item = danger.timeline.find((t) => t.text.startsWith('Crush risk near'))
    expect(item).toMatchObject({ atMin: 2, untilMin: 5 })
    expect(item?.text).toContain('pause entry and let people in in batches')
    const amber = buildEventPlan(exampleTemple, exampleEveningRush, run({}, { frames: [frame(0, 1), frame(180, 3.5)] }))
    expect(amber.timeline.find((t) => t.text.startsWith('Crowded near'))?.atMin).toBe(3)
    expect(buildEventPlan(exampleTemple, exampleEveningRush, run()).timeline.some((t) => /Crowded|Crush/.test(t.text))).toBe(false)
  })
})
