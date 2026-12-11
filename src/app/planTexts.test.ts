import { describe, expect, it } from 'vitest'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { AdviseRequest, EventPlan } from '../shared/types'
import { clockAt, localPlan } from './plan'

// Event plan texts in the offline plan (C11). Same fixture as ai/fixtures/advise_society.json.
const eventPlan: EventPlan = {
  verdict: 'safe',
  expectedPeople: 920,
  safeLimit: null,
  parking: [
    { lotId: 'parking-a', label: 'Parking A', capacity: 30, carsParked: 30, fullAtMin: 20, fillOrder: 1 },
    { lotId: 'parking-b', label: 'Parking B', capacity: 40, carsParked: 35, fillOrder: 2 },
  ],
  overflowCars: 0,
  signs: [
    { id: 'S1', p: { x: 40, y: -82 }, headingDeg: 0, arrow: 'straight', audience: 'walk', kind: 'event', label: 'Event lawn' },
    { id: 'S2', p: { x: 40, y: -80 }, headingDeg: 90, arrow: 'left', audience: 'drive', kind: 'parking', label: 'Parking A' },
  ],
  barricades: [],
  posts: [
    { id: 'V1', p: { x: 40, y: -90 }, people: 2, duty: 'At Main gate: keep people moving' },
    { id: 'V2', p: { x: 50, y: -88 }, people: 1, duty: 'Close Parking A when full and send cars to Parking B' },
  ],
  timeline: [
    { atMin: 0, untilMin: 60, text: 'Guests arrive' },
    { atMin: 20, text: 'Parking A full: send cars to Parking B' },
    { atMin: 65, text: 'Everyone is in' },
  ],
}

const req = (language: 'en' | 'hi'): AdviseRequest => ({
  layout: shantiVihar,
  scenario: newYearEvening,
  before: { peakDensity: 0.7, peakDensityAt: { x: 5, y: 11 }, peakDensityAtSec: 1354, minutesAboveDanger: 0, maxJamLengthM: 36, avgCarDelayMin: 0.2, timeToClearMin: 65 },
  eventPlan,
  language,
})

describe('event plan texts in the offline plan', () => {
  it('works out clock times from the start time', () => {
    expect(clockAt('19:00', 20)).toBe('19:20')
    expect(clockAt('23:30', 45)).toBe('00:15')
    expect(clockAt(undefined, 20)).toBe('+20 min')
  })

  it.each(['en', 'hi'] as const)('gives all four texts in %s, within their limits', (language) => {
    const plan = localPlan(req(language))
    expect(plan.guestMessage!.length).toBeLessThanOrEqual(700)
    expect(plan.residentMessage!.length).toBeLessThanOrEqual(500)
    expect(plan.guestMessage).toContain('19:00')
    expect(plan.guestMessage).toContain('19:20')
    expect(plan.signTexts!.map((s) => s.id)).toEqual(['S1', 'S2'])
    expect(plan.signTexts!.every((s) => s.text.split(' ').length <= 4)).toBe(true)
    expect(plan.postCards!.map((c) => c.id)).toEqual(['V1', 'V2'])
    expect(plan.postCards!.every((c) => c.text.split('\n').length === 2)).toBe(true)
  })

  it('writes Hindi banner texts', () => {
    expect(localPlan(req('hi')).signTexts).toEqual([
      { id: 'S1', text: 'कार्यक्रम स्थल' },
      { id: 'S2', text: 'पार्किंग A' },
    ])
  })

  it('reads the same as the server template', () => {
    expect(localPlan(req('en')).guestMessage).toBe(
      'New Year evening at Shanti Vihar society, from 19:00. Please come in by the Main gate. On foot from the bus stop? Use the Side gate. Cars: park in Parking A (30), then Parking B (40). Parking A is usually full by 19:20. Two-wheelers: park in Parking B. Please keep children with you and follow the volunteers.',
    )
  })

  it('leaves the texts out without an event plan', () => {
    const { eventPlan: _drop, ...plain } = req('en')
    void _drop
    expect(localPlan(plain).guestMessage).toBeUndefined()
  })
})
