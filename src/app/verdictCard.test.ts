import { describe, expect, it } from 'vitest'
import { kartikPurnimaMorning } from '../shared/examples'
import type { EventPlan } from '../shared/types'
import { nextActions, verdictCard } from './eventPlanView'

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
    expect(c.limit).toBe('About 1,600 to 1,700 people in the same time')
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
})
