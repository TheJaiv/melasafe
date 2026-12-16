import { describe, expect, it } from 'vitest'
import { kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { Metrics, SimResult } from '../shared/types'
import { mockEventPlan, peopleExpected } from './eventPlanFixture'
import { arrivalWindowText, crushWindow, verdictLine } from './eventPlanView'

const metrics: Metrics = {
  peakDensity: 6,
  peakDensityAt: { x: 40, y: -85 },
  peakDensityAtSec: 2400,
  minutesAboveDanger: 30,
  maxJamLengthM: 250,
  avgCarDelayMin: 6,
  timeToClearMin: 75,
}
const result: SimResult = { metrics, frames: [] }

describe('peopleExpected', () => {
  it('counts walkers, car passengers and two riders per two-wheeler', () => {
    expect(peopleExpected(newYearEvening)).toBe(400 + 120 * 3 + 80 * 2)
  })
})

describe('mockEventPlan', () => {
  const plan = mockEventPlan(shantiVihar, newYearEvening, result)

  it('says unsafe when an area is at crush risk for a minute or more', () => {
    expect(plan.verdict).toBe('unsafe')
    expect(
      mockEventPlan(shantiVihar, newYearEvening, {
        ...result,
        metrics: { ...metrics, minutesAboveDanger: 0, peakDensity: 2, maxJamLengthM: 0 },
      }).verdict,
    ).toBe(
      'tight', // 120 cars for 70 spaces still overflow
    )
  })

  it('lists every parking lot, fills them in order and counts the cars that do not fit', () => {
    expect(plan.parking.map((p) => p.label)).toEqual(['Parking A', 'Parking B'])
    expect(plan.parking.map((p) => p.fillOrder)).toEqual([1, 2])
    expect(plan.overflowCars).toBe(120 - 70)
    expect(plan.parking.every((p) => p.carsParked <= p.capacity)).toBe(true)
  })

  it('puts a banner, a volunteer post at every gate, and a timeline in order', () => {
    expect(plan.signs.length).toBeGreaterThanOrEqual(2)
    expect(plan.signs.map((s) => s.id)).toEqual(plan.signs.map((_, i) => `S${i + 1}`))
    expect(plan.posts.length).toBeGreaterThanOrEqual(2)
    expect(plan.posts[0].id).toBe('V1')
    const at = plan.timeline.map((t) => t.atMin)
    expect(at).toEqual([...at].sort((a, b) => a - b))
  })

  it('is plain JSON', () => {
    expect(JSON.parse(JSON.stringify(plan))).toEqual(plan)
  })

  it('works on the Pushkar demo too', () => {
    const p = mockEventPlan(pushkarTemple, kartikPurnimaMorning, result)
    expect(p.parking).toHaveLength(1)
    expect(p.posts.length).toBeGreaterThan(0)
  })
})

describe('verdictLine', () => {
  const plan = mockEventPlan(shantiVihar, newYearEvening, result)

  it('says how many are coming, how many it holds, and when and where it is worst', () => {
    const line = verdictLine({ ...plan, safeLimit: 800 }, newYearEvening, 'the main gate')
    expect(line).toBe('Not safe for 920 people arriving over 60 minutes. This layout holds about 800 people coming over the same 60 minutes. Crush risk near the main gate, 7:30 to 8:00 PM.')
  })

  it('shows the safe limit as a range, or one figure when low and high agree (A28)', () => {
    expect(verdictLine({ ...plan, safeLimit: 1733, safeLimitRange: { low: 1500, high: 1900 } }, newYearEvening, 'x')).toContain('holds about 1,500 to 1,900 people coming over the same 60 minutes')
    expect(verdictLine({ ...plan, safeLimit: 1733, safeLimitRange: { low: 1700, high: 1700 } }, newYearEvening, 'x')).toContain('holds about 1,700 people coming over the same 60 minutes')
  })

  it('never says "at once", and never gives the limit to the unit (DECISIONS 09:45)', () => {
    const line = verdictLine({ ...plan, safeLimit: 1733, safeLimitRange: undefined }, newYearEvening, 'x')
    expect(line).not.toContain('at once')
    expect(line).toContain('holds about 1,700 people coming over the same 60 minutes')
    expect(verdictLine({ ...plan, safeLimit: 847, safeLimitRange: undefined }, newYearEvening, 'x')).toContain('holds about 850 ')
  })

  it('says over what time people arrive, or that they leave together', () => {
    expect(arrivalWindowText(kartikPurnimaMorning)).toBe('most arriving within 24 minutes')
    expect(arrivalWindowText({ ...newYearEvening, arrivalEndMin: 150 })).toBe('arriving over 2.5 hours')
    expect(arrivalWindowText({ ...newYearEvening, arrivalEndMin: 75 })).toBe('arriving over 75 minutes')
    expect(arrivalWindowText({ ...newYearEvening, arrivalEndMin: 0 })).toBe('arriving together')
    expect(arrivalWindowText({ ...newYearEvening, mode: 'exit-all' })).toBe('leaving at once')
  })

  it('says it is checking while the safe limit is unknown', () => {
    expect(verdictLine({ ...plan, safeLimit: null }, newYearEvening, 'the main gate')).toContain('Checking how many it holds')
  })

  it('says when cars find no parking, so a tight verdict has its reason', () => {
    const tight = { ...plan, verdict: 'tight' as const, safeLimit: 3436, timeline: [], overflowCars: 82 }
    expect(verdictLine(tight, newYearEvening, 'x')).toBe('Tight for 920 people arriving over 60 minutes. This layout holds about 3,400 people coming over the same 60 minutes. 82 cars find no parking.')
    expect(verdictLine({ ...tight, overflowCars: 1 }, newYearEvening, 'x')).toContain('1 car finds no parking.')
  })

  it('reads well when the event is safe', () => {
    const safe = { ...plan, verdict: 'safe' as const, safeLimit: 2000, timeline: [] }
    expect(verdictLine(safe, newYearEvening, 'x')).toBe('Safe for 920 people arriving over 60 minutes. This layout holds about 2,000 people coming over the same 60 minutes.')
  })
})

describe('crushWindow', () => {
  it('takes the crush-risk item from the timeline', () => {
    expect(crushWindow([{ atMin: 30, untilMin: 70, text: 'Crush risk near the gate: pause entry' }])).toEqual({
      atMin: 30,
      untilMin: 70,
      crush: true,
    })
    expect(crushWindow([{ atMin: 30, untilMin: 40, text: 'Crowded near the gate' }])).toEqual({ atMin: 30, untilMin: 40, crush: false })
    expect(crushWindow([{ atMin: 5, text: 'Everyone is in' }])).toBeNull()
  })
})
