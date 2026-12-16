import { describe, expect, it } from 'vitest'
import type { EventPlan, LadderStep, Metrics } from '../../shared/types'
import { dayFinding, moreFinding, saferFinding, shortCause, wholeRunSpeed } from './findings'

const plan = (p: Partial<EventPlan>): EventPlan => ({ verdict: 'safe', expectedPeople: 100, safeLimit: null, parking: [], overflowCars: 0, signs: [], barricades: [], posts: [], timeline: [], ...p })
const rung = (factor: number, crushRuns: number): LadderStep => ({ factor, people: 100 * factor, runs: 4, crushRuns, minutesAboveDanger: { min: 0, max: crushRuns } })
const metrics = (minutesAboveDanger: number) => ({ minutesAboveDanger }) as Metrics

describe('the strip', () => {
  it('counts what the day needs, and leaves out what it does not', () => {
    expect(dayFinding(plan({ posts: [{ people: 1 }, { people: 3 }] as EventPlan['posts'], signs: [{}] as EventPlan['signs'] }))).toBe('4 volunteers, 1 banner')
    expect(dayFinding(plan({}))).toBe('Hour by hour')
  })
  it('says where a bigger crowd stops being fine, and never guesses while it is working', () => {
    expect(moreFinding(plan({}))).toBe('Working…')
    expect(moreFinding(plan({ ladder: [] }))).toBe('Not worked out')
    expect(moreFinding(plan({ ladder: [rung(1, 0), rung(1.5, 2)] }))).toBe('Crush risk at 1.5×')
    expect(moreFinding(plan({ ladder: [rung(1, 1), rung(1.5, 2)] }))).toBe('Too many already')
    expect(moreFinding(plan({ ladder: [rung(1, 0), rung(3, 0)] }))).toBe('Fine up to 3×')
  })
  it('shows the minutes at risk, then before and after', () => {
    expect(saferFinding(metrics(0))).toBe('Nothing to fix')
    expect(saferFinding(metrics(0.5))).toBe('Under 1 min at risk')
    expect(saferFinding(metrics(99))).toBe('99 min at crush risk')
    expect(saferFinding(metrics(99), { before: metrics(99), after: metrics(35) })).toBe('99 to 35 min at risk')
  })
  it('never says "Nothing to fix" for a Tight plan (B48)', () => {
    const calm = { minutesAboveDanger: 0, peakDensity: 1, maxJamLengthM: 0 } as Metrics
    expect(saferFinding(calm)).toBe('Nothing to fix')
    expect(saferFinding({ ...calm, peakDensity: 3.4 })).toBe('Crowded at the peak')
    expect(saferFinding(calm, null, 82)).toBe('82 cars too many')
    expect(saferFinding({ ...calm, maxJamLengthM: 240 })).toBe('Long car queue')
    expect(saferFinding({ ...calm, peakDensity: 3.4 }, { before: { ...calm, peakDensity: 3.4 }, after: calm })).toBe('3.4 to 1.0 people per m²')
  })
  it('does not call a crowd above the safe number fine (B48)', () => {
    const steps = [rung(1, 0), rung(1.5, 0), rung(2, 4)]
    expect(moreFinding(plan({ ladder: steps, safeLimit: 120, safeLimitRange: { low: 110, high: 120 } }))).toBe('Too many from 1.5×')
    expect(moreFinding(plan({ ladder: steps, safeLimit: 60 }))).toBe('Over the safe number')
    expect(moreFinding(plan({ ladder: steps, safeLimit: 150 }))).toBe('Crush risk at 2×')
  })
})

describe('the reason in a few words', () => {
  // The sentences are the simulator's own (limitBecause in src/sim/eventPlan.ts).
  it.each([
    ['At the peak about 168 people a minute reach Sanctum (darshan), which lets in 40 a minute (our assumption)', '168 come, 40 get in'],
    ['The gate is 3 m wide: about 246 people a minute (the Green Guide rate), against 250 at the peak: 125 arriving and 125 leaving the same way', '250 come, 246 fit'],
    ['The 2 gates are 4 m wide in all: about 328 people a minute (the Green Guide rate), against 400 arriving at the peak', '400 come, 328 fit'],
    ['The 2 gates are 4.2 m wide in all: about 344 people a minute (the Green Guide rate), against 600 leaving at the peak', '600 leave, 344 fit'],
    [
      'Entrance 1 (west side) is 3 m wide: about 246 people a minute (the Green Guide rate), against 200 at the peak: 100 arriving and 100 leaving the same way. That looks like enough, but in the simulation the busiest spot, Event spot, reaches 3.6 people per m² (crush risk starts at 5).',
      '3.6 people per m²',
    ],
    ['Parking: 2 lots hold 70 cars, 152 come, 82 find no space', '82 cars too many'],
    ['Parking: none is marked, and 82 cars find no space', '82 cars too many'],
  ])('%s', (text, big) => {
    expect(shortCause(text)?.big).toBe(big)
  })
  it('says nothing about a sentence it does not know', () => {
    expect(shortCause('Something new')).toBeNull()
    expect(shortCause(null)).toBeNull()
  })
})

it('shows the whole event in about half a minute, and never faster than 25 seconds', () => {
  expect(wholeRunSpeed({ durationMin: 150 }, [1, 4, 16])).toBe(4)
  expect(wholeRunSpeed({ durationMin: 420 }, [1, 4, 16])).toBe(16)
  expect(wholeRunSpeed({ durationMin: 20 }, [1, 4, 16])).toBe(1)
})
