import { describe, expect, it } from 'vitest'
import { kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { EventPlan, Metrics } from '../shared/types'
import { annexureText } from './annexureText'
import { mockEventPlan } from './eventPlanFixture'

const metrics: Metrics = {
  peakDensity: 8,
  peakDensityAt: { x: 0, y: 0 },
  peakDensityAtSec: 3600,
  minutesAboveDanger: 99,
  maxJamLengthM: 1236,
  avgCarDelayMin: 17.5,
  timeToClearMin: 150,
}
const result = { metrics, frames: [], lots: [], overflowCars: 0 }

function planFor(layout = pushkarTemple, scenario = kartikPurnimaMorning): EventPlan {
  return {
    ...mockEventPlan(layout, scenario, result),
    safeLimit: 1650,
    safeLimitRange: { low: 1600, high: 1700 },
    limitBecause: 'At the peak about 168 people a minute reach the sanctum, which lets in 40 a minute (our assumption)',
  }
}

describe('annexureText (B22)', () => {
  it('has the nine headings of NDMA Appendix 3.2, in order', () => {
    const a = annexureText(planFor(), pushkarTemple, kartikPurnimaMorning, metrics, 'the sanctum', 'en')
    expect(a.sections.map((s) => `${s.num} ${s.title}`)).toEqual([
      '1 Event / venue details',
      '2 Site plan',
      '3 Hazard and risk assessment',
      '4 Safety and security plan',
      '5 Preparedness and capacity building',
      '6 Health, hygiene and medical services',
      '7 Emergency response plan',
      '8 Event / venue plan management: rehearsal, review and revision',
      '9 Event approval',
    ])
  })

  it('sets the claimed crowd against the safe range and its reason, never to the unit', () => {
    const a = annexureText(planFor(), pushkarTemple, kartikPurnimaMorning, metrics, 'the sanctum', 'en')
    const expected = a.sections[0].items.find((i) => i.num === '1.4')!.lines!
    expect(expected[0]).toBe(`Claimed: ${planFor().expectedPeople.toLocaleString('en-IN')} people, most arriving within 24 minutes.`)
    expect(expected[1]).toContain('holds about 1,600 to 1,700 in the same time')
    expect(expected[2]).toMatch(/^What sets the limit: At the peak/)
    expect(JSON.stringify(a)).not.toContain('1,650')
    expect(JSON.stringify(a)).not.toContain('at once')
  })

  it('lists every gate with its width, and the parking', () => {
    const a = annexureText(planFor(shantiVihar, newYearEvening), shantiVihar, newYearEvening, metrics, 'the lawn', 'en')
    const gates = a.sections[1].items.find((i) => i.num === '2.6')!.lines!
    expect(gates).toHaveLength(shantiVihar.elements.filter((e) => e.kind === 'gate').length)
    for (const g of gates) expect(g).toMatch(/ m wide/)
    expect(a.sections[1].items.find((i) => i.num === '2.13')!.lines!.join(' ')).toMatch(/Parking A/)
  })

  it('leaves what MelaSafe cannot know to the organiser, and invents nothing for it', () => {
    const a = annexureText(planFor(), pushkarTemple, kartikPurnimaMorning, metrics, 'the sanctum', 'en')
    for (const num of ['6', '7', '8']) expect(a.sections.find((s) => s.num === num)!.items).toEqual([])
    expect(a.sections[2].items[1].lines).toBeNull() // other hazards
    expect(a.sections[0].rest).toMatch(/contact details/)
    expect(a.toFill).toBe('To be filled by the organiser')
    expect(a.footer).toBe('Prepared with MelaSafe, a planning aid. Figures are estimates from a simulation.')
  })

  it('prints in Hindi, with the same headings and numbers', () => {
    const en = annexureText(planFor(), pushkarTemple, kartikPurnimaMorning, metrics, 'the sanctum', 'en')
    const hi = annexureText(planFor(), pushkarTemple, kartikPurnimaMorning, metrics, 'the sanctum', 'hi')
    expect(hi.sections.map((s) => s.num)).toEqual(en.sections.map((s) => s.num))
    expect(hi.sections[0].title).toBe('कार्यक्रम / स्थल का विवरण')
    expect(hi.toFill).toBe('आयोजक द्वारा भरा जाए')
    const capacity = hi.sections[0].items.find((i) => i.num === '1.4')!.lines!
    expect(capacity[0]).toContain('ज़्यादातर 24 मिनट के भीतर आते हुए')
    expect(capacity[1]).toContain('1,600 to 1,700')
  })
})

describe('annexure conditions and ambulance (D06)', () => {
  const rec = (a: ReturnType<typeof annexureText>) => a.sections[8].items[0]
  const amb = (a: ReturnType<typeof annexureText>) => a.sections[4].items.find((i) => i.num === '5.7')!
  const ambulance = { fromNodeId: 'none', atMin: 51, minutes: 14, freeFlowMinutes: 4 }

  it('with no tested change, says so and approves only up to the safe range', () => {
    const plan = { ...planFor(), verdict: 'unsafe' as const }
    const a = annexureText(plan, pushkarTemple, kartikPurnimaMorning, metrics, 'the sanctum', 'en', '', { ambulance })
    expect(rec(a).lines).toEqual([`No tested change makes ${plan.expectedPeople.toLocaleString('en-IN')} people safe. Approve up to 1,600 to 1,700.`])
    expect(amb(a).lines![0]).toBe('An ambulance from the nearest main road to the venue at the busiest moment (5:51 AM): about 14 min; on a free road, 4 min.')
  })

  it('a tested change that removes crush risk becomes a condition, with its full-run numbers', () => {
    const plan = { ...planFor(), verdict: 'unsafe' as const }
    const a = annexureText(plan, pushkarTemple, kartikPurnimaMorning, metrics, 'the sanctum', 'en', '', {
      tested: { description: 'Hold people at the parking ground and let 40 a minute in', after: { ...metrics, minutesAboveDanger: 0 }, safer: true },
    })
    const lines = rec(a).lines!
    expect(lines[0]).toMatch(/^Approve up to 1,600 to 1,700 as planned, or .* people with these conditions:$/)
    expect(lines[1]).toBe('Hold people at the parking ground and let 40 a minute in (checked with a full run: 99 min at crush risk before, 0 after).')
    expect(lines.some((l) => l.startsWith('Volunteers:'))).toBe(true)
  })

  it('a change that only lowers the risk is not a condition; one that failed the Safer rule is never mentioned', () => {
    const plan = { ...planFor(), verdict: 'unsafe' as const }
    const lowers = annexureText(plan, pushkarTemple, kartikPurnimaMorning, metrics, 'x', 'en', '', {
      tested: { description: 'Widen the main steps', after: { ...metrics, minutesAboveDanger: 40 }, safer: true },
    })
    expect(rec(lowers).lines![0]).toBe('Approve up to 1,600 to 1,700. A tested change, widen the main steps, cuts time at crush risk from 99 to 40 min in a full run, but does not remove it.')
    const failed = annexureText(plan, pushkarTemple, kartikPurnimaMorning, metrics, 'x', 'en', '', {
      tested: { description: 'Widen the main steps', after: { ...metrics, minutesAboveDanger: 0 }, safer: false },
    })
    expect(JSON.stringify(failed)).not.toContain('Widen the main steps')
  })

  it('an ambulance that never arrived says so; no ambulance run leaves 5.7 to the organiser', () => {
    const a = annexureText(planFor(shantiVihar, newYearEvening), shantiVihar, newYearEvening, metrics, 'x', 'en', '', {
      ambulance: { ...ambulance, minutes: null },
    })
    expect(amb(a).lines![0]).toMatch(/did not reach the venue at the busiest moment/)
    expect(amb(annexureText(planFor(), pushkarTemple, kartikPurnimaMorning, metrics, 'x', 'en')).lines).toBeNull()
  })

  it('prints in Hindi too', () => {
    const plan = { ...planFor(), verdict: 'unsafe' as const }
    const hi = annexureText(plan, pushkarTemple, kartikPurnimaMorning, metrics, 'x', 'hi', '', { ambulance })
    expect(rec(hi).lines![0]).toContain('कोई जाँचा गया बदलाव')
    expect(amb(hi).lines![0]).toContain('लगभग 14 मिनट')
  })
})
