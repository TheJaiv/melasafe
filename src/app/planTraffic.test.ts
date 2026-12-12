// Traffic advisory and slot messages in the on-device template plan, and kept from the API reply (task C15).
import { describe, expect, it } from 'vitest'
import cached from '../../public/venues/pushkar.roads.json'
import { kartikPurnimaMorning } from '../shared/examples'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { AdviseRequest, Metrics, SimResult } from '../shared/types'
import { exampleWithRoads, parseRoads } from './exampleVenue'
import { localPlan, parsePlan } from './plan'
import { mockTrafficPlan } from './trafficPlanFixture'
import { arrivalSlots, slotMessage, trafficAdvisory } from './trafficText'

const pushkar = exampleWithRoads(parseRoads(cached))
const before: Metrics = { peakDensity: 8, peakDensityAt: { x: 0, y: 0 }, peakDensityAtSec: 3000, minutesAboveDanger: 99, maxJamLengthM: 1236, avgCarDelayMin: 17.5, timeToClearMin: 150 }
const plan = mockTrafficPlan(pushkar, { metrics: before, frames: [] } as unknown as SimResult)
const slots = arrivalSlots(shantiVihar, newYearEvening)

const trafficReq = (language: 'en' | 'hi'): AdviseRequest => ({ layout: pushkar, scenario: kartikPurnimaMorning, before, language, trafficPlan: plan })
const slotsReq = (language: 'en' | 'hi'): AdviseRequest => ({ layout: shantiVihar, scenario: newYearEvening, before, language, slots })
const devanagari = (s: string) => [...s].filter((c) => c >= 'ऀ' && c <= 'ॿ').length

describe('traffic texts in the template plan (C15)', () => {
  it('uses the app’s English advisory and slot messages', () => {
    expect(localPlan(trafficReq('en')).trafficAdvisory).toBe(trafficAdvisory(plan, pushkar, kartikPurnimaMorning))
    const msgs = localPlan(slotsReq('en')).slotMessages!
    expect(msgs.map((m) => m.fromMin)).toEqual(slots.map((s) => s.fromMin))
    expect(msgs[0].text).toBe(slotMessage(slots[0], shantiVihar, newYearEvening))
  })

  it('writes them in Hindi, keeping the map’s road and place names', () => {
    const text = localPlan(trafficReq('hi')).trafficAdvisory!
    expect(text.length).toBeLessThanOrEqual(900)
    expect(text).toMatch(/^यातायात सूचना: Kartik Purnima morning/)
    expect(text).toMatch(/एम्बुलेंस का रास्ता हर समय खाली रखें/)
    expect(devanagari(text)).toBeGreaterThan(100)
    const names = pushkar.roads.segments.map((s) => s.name).filter(Boolean) as string[]
    expect(names.some((n) => text.includes(n))).toBe(true)

    const msgs = localPlan(slotsReq('hi')).slotMessages!
    expect(msgs).toHaveLength(slots.length)
    expect(msgs[0].text).toMatch(/कृपया .+ से .+ के बीच आएँ/)
    expect(msgs[0].text).toMatch(/Parking A में पार्क करें/)
    for (const m of msgs) expect(m.text.length).toBeLessThanOrEqual(300)
  })

  it('adds nothing when the request has no traffic plan or slots', () => {
    const p = localPlan({ layout: shantiVihar, scenario: newYearEvening, before, language: 'en' })
    expect(p.trafficAdvisory).toBeUndefined()
    expect(p.slotMessages).toBeUndefined()
  })

  it('keeps both from the API reply and drops bad slot rows', () => {
    const p = parsePlan({
      summary: 'ok',
      changes: [],
      volunteerSpots: [],
      announcements: [],
      model: 'adaption:gemma-4-31b-it',
      trafficAdvisory: 'Traffic advisory, Kartik Purnima morning.',
      slotMessages: [{ fromMin: 0, text: 'Please come between 7:00 PM and 7:30 PM.' }, { fromMin: 'x', text: 'bad' }, { fromMin: 30, text: '' }],
    })!
    expect(p.trafficAdvisory).toBe('Traffic advisory, Kartik Purnima morning.')
    expect(p.slotMessages).toEqual([{ fromMin: 0, text: 'Please come between 7:00 PM and 7:30 PM.' }])
  })
})
