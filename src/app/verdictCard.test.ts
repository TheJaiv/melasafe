import { describe, expect, it } from 'vitest'
import { kartikPurnimaMorning } from '../shared/examples'
import type { EventPlan, PlanSign } from '../shared/types'
import { groupSigns, nextActions, verdictCard } from './eventPlanView'

const plan = {
  verdict: 'unsafe',
  expectedPeople: 6700,
  safeLimit: 1650,
  safeLimitRange: { low: 1600, high: 1700 },
  limitBecause: 'About 168 people a minute reach the sanctum.',
  overflowCars: 0,
  parking: [],
  signs: [],
  barricades: [{ id: 'B1', points: [], reason: 'Queue line' }],
  posts: [{ id: 'V1', p: { x: 0, y: 0 }, people: 6, duty: 'Keep the gate clear' }],
  timeline: [
    { atMin: 45, untilMin: 50, text: 'Busiest arrivals. Have every volunteer in place before this' },
    { atMin: 51, untilMin: 150, text: 'Crush risk near Sanctum: pause entry and let people in in batches' },
  ],
} as unknown as EventPlan

describe('verdictCard', () => {
  it('gives the verdict, limit, risk window and cause separately', () => {
    const c = verdictCard(plan, kartikPurnimaMorning, 'the sanctum', false)
    expect(c.word).toBe('Not safe')
    expect(c.limit).toBe('About 1,600 to 1,700 people if most arrive within the same 24 minutes')
    expect(c.risk).toEqual({ label: 'Crush risk', text: 'Near the sanctum, 5:51 to 7:30 AM' })
    expect(c.cause).toContain('168')
  })

  it('says it is checking while there is no limit yet', () => {
    const unknown = { ...plan, safeLimit: null, safeLimitRange: undefined }
    expect(verdictCard(unknown, kartikPurnimaMorning, 'x', true).limit).toBe('checking')
    expect(verdictCard(unknown, kartikPurnimaMorning, 'x', false).limit).toBeNull()
  })
})

describe('nextActions', () => {
  it('takes at most three lines from the plan itself, risk first', () => {
    const a = nextActions(plan, kartikPurnimaMorning)
    expect(a[0]).toBe('5:51 to 7:30 AM: Crush risk near Sanctum: pause entry and let people in in batches')
    expect(a[1]).toBe('Have 6 volunteers in place before 5:45 AM, when arrivals are busiest.')
    expect(a).toHaveLength(3)
  })

  it('never has volunteers arrive after the crowd has started to pack (B42)', () => {
    const early = {
      ...plan,
      timeline: [
        { atMin: 18, untilMin: 150, text: 'Crush risk near Sanctum: pause entry and let people in in batches. Have every volunteer in place before this' },
        { atMin: 48, untilMin: 53, text: 'Busiest arrivals: about 1,500 people in 5 minutes' },
      ],
    }
    const a = nextActions(early, kartikPurnimaMorning)
    expect(a[0]).toBe('5:18 to 7:30 AM: Crush risk near Sanctum: pause entry and let people in in batches')
    expect(a[1]).toBe('Have 6 volunteers in place before 5:18 AM, when it starts to pack.')
  })
})

describe('groupSigns', () => {
  it('puts banners with the same words for the same people together', () => {
    const sign = (id: string, label: string, audience: 'walk' | 'drive') => ({ id, label, audience, p: { x: 0, y: 0 }, arrow: 'left' as const, headingDeg: 0, kind: 'direction' }) as unknown as PlanSign
    const groups = groupSigns([sign('S1', 'Parking', 'drive'), sign('S2', 'Gate', 'walk'), sign('S3', 'Parking', 'drive')])
    expect(groups.map((g) => [g.label, g.signs.map((s) => s.id)])).toEqual([
      ['Parking', ['S1', 'S3']],
      ['Gate', ['S2']],
    ])
  })
})
