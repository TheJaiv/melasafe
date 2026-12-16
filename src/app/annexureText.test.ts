import { describe, expect, it } from 'vitest'
import { verdictLine } from './eventPlanView'
import { kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { EventPlan, Metrics } from '../shared/types'
import { annexureText, causeInHindi, mergeSameLines } from './annexureText'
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
    expect(expected[1]).toContain('holds about 1,600 to 1,700 people if most arrive within the same 24 minutes')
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
    expect(capacity[1]).toContain('1,600 से 1,700') // B29: the range's "to" in Hindi too
  })
})

describe('annexure conditions and ambulance (D06)', () => {
  const rec = (a: ReturnType<typeof annexureText>) => a.sections[8].items[0]
  const amb = (a: ReturnType<typeof annexureText>) => a.sections[4].items.find((i) => i.num === '5.7')!
  const ambulance = { fromNodeId: 'none', atMin: 51, minutes: 14, freeFlowMinutes: 4 }

  it('with no change tested, says that and approves only up to the safe range; "no tested change" only when one was (B39)', () => {
    const plan = { ...planFor(), verdict: 'unsafe' as const }
    const a = annexureText(plan, pushkarTemple, kartikPurnimaMorning, metrics, 'the sanctum', 'en', '', { ambulance })
    expect(rec(a).lines).toEqual(['No change was tested. Approve up to 1,600 to 1,700.'])
    const failed = annexureText(plan, pushkarTemple, kartikPurnimaMorning, metrics, 'the sanctum', 'en', '', { tested: { description: 'Widen the main steps', after: metrics, safer: false } })
    expect(rec(failed).lines).toEqual([`No tested change makes ${plan.expectedPeople.toLocaleString('en-IN')} people safe. Approve up to 1,600 to 1,700.`])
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
    expect(rec(hi).lines![0]).toContain('कोई बदलाव जाँचा नहीं गया')
    expect(amb(hi).lines![0]).toContain('लगभग 14 मिनट')
  })
})

describe('the quick check approves nothing (B39)', () => {
  const calm = { ...metrics, minutesAboveDanger: 0, peakDensity: 1.3 }
  const safe = { ...planFor(), verdict: 'safe' as const, posts: [], barricades: [], parking: [], signs: [] }

  it('no approval, no conditions and no "None needed", in either language, even for a run with no crush risk', () => {
    for (const language of ['en', 'hi'] as const) {
      const text = JSON.stringify(annexureText(safe, pushkarTemple, kartikPurnimaMorning, calm, 'x', language, '', { quick: true }))
      expect(text).not.toMatch(/Approve |as planned|with these conditions|None needed|अनुमति दें|इन शर्तों के साथ/)
      expect(text).toContain(language === 'en' ? 'No recommendation: this was a quick check.' : 'कोई सिफ़ारिश नहीं')
    }
    const volunteers = annexureText(safe, pushkarTemple, kartikPurnimaMorning, calm, 'x', 'en', '', { quick: true }).sections[3].items.find((i) => i.num === '4.5')!
    expect(volunteers.lines).toEqual(['Not worked out in the quick check.'])
  })

  it('a full plan with nothing to ask for has no empty "with these conditions"', () => {
    const a = annexureText(safe, pushkarTemple, kartikPurnimaMorning, calm, 'x', 'en')
    expect(a.recommendation!.lines).toEqual([`Approve ${safe.expectedPeople.toLocaleString('en-IN')} people as planned.`])
  })

  it('the one-page plan uses the headline of the screen', () => {
    expect(verdictLine(safe, kartikPurnimaMorning, 'x', false, 'No crush risk found in this rough check')).toMatch(/^No crush risk found in this rough check, for 6,700 people, most arriving/)
    expect(verdictLine(safe, kartikPurnimaMorning, 'x', false)).toMatch(/^Safe for 6,700 people/)
  })
})

describe('annexure on paper (B29)', () => {
  it('puts the recommendation at the top, the same item section 9 points to', () => {
    const plan = { ...planFor(), verdict: 'unsafe' as const }
    const a = annexureText(plan, pushkarTemple, kartikPurnimaMorning, metrics, 'x', 'en')
    expect(a.recommendation?.lines?.[0]).toMatch(/^No change was tested\. Approve up to/)
    expect(a.sections[8].items[0]).toBe(a.recommendation)
    expect(a.recSeeAbove).toMatch(/box under the title/)
  })

  it('merges sign lines that differ only in their id', () => {
    expect(
      mergeSameLines(['S10 “Exit”, turn left, near Gate 2', 'S11 “Way in”, straight on, near Gate 1', 'S12 “Exit”, turn left, near Gate 2', 'S13 “Exit”, turn left, near Gate 2']),
    ).toEqual(['S10, S12, S13: “Exit”, turn left, near Gate 2', 'S11 “Way in”, straight on, near Gate 1'])
    expect(mergeSameLines(['None needed.'])).toEqual(['None needed.'])
  })

  it('gives the limit’s cause in Hindi, keeping names and numbers', () => {
    expect(causeInHindi('At the peak about 168 people a minute reach the sanctum, which lets in 40 a minute (our assumption)')).toBe(
      'सबसे व्यस्त समय में लगभग 168 लोग प्रति मिनट the sanctum तक पहुँचते हैं, जहाँ प्रति मिनट 40 लोग अंदर जा पाते हैं (हमारी मान्यता)',
    )
    expect(causeInHindi('The 3 gates are 7.5 m wide in all: about 615 people a minute (the Green Guide rate), against 700 arriving at the peak')).toMatch(
      /^3 द्वार कुल 7.5 मीटर चौड़े: लगभग 615 .* 700 लोग प्रति मिनट आते हैं$/,
    )
    expect(causeInHindi('Main gate is 4 m wide: about 328 people a minute (the Green Guide rate), against 90 leaving at the peak')).toMatch(/^Main gate 4 मीटर चौड़ा.*निकलते हैं$/)
    expect(causeInHindi('Parking: 2 lots hold 70 cars, 152 come, 82 find no space')).toBe('पार्किंग: 2 जगहों में 70 कारों की जगह, 152 कारें आती हैं, 82 को जगह नहीं मिलती')
    const crowd = causeInHindi(
      'Nothing is short here: the 2 gates are 6 m wide in all: about 492 people a minute (the Green Guide rate), against 40 arriving at the peak. The busiest spot, the lawn, reaches 1.2 people per m² (crush risk starts at 5).',
    )
    expect(crowd).toMatch(/^यहाँ कुछ कम नहीं पड़ता: 2 द्वार कुल 6 मीटर/)
    expect(crowd).toContain('सबसे भीड़ वाली जगह, the lawn, पर 1.2 लोग प्रति m²')
    // A39: people also leave by the entrance, and an entrance that looks wide enough but jams.
    const both = 'Entrance 1 (west side) is 3 m wide: about 246 people a minute (the Green Guide rate), against 250 at the peak: 125 arriving and 125 leaving the same way'
    const bothHi =
      'Entrance 1 (west side) 3 मीटर चौड़ा: लगभग 246 लोग प्रति मिनट (Green Guide दर), जबकि सबसे व्यस्त समय में 250 लोग प्रति मिनट: 125 आते हैं और 125 इसी रास्ते से निकलते हैं'
    const jam = '. That looks like enough, but in the simulation the busiest spot, Entrance 1 (west side), reaches 8 people per m² (crush risk starts at 5).'
    expect(causeInHindi(both)).toBe(bothHi)
    expect(causeInHindi(both + jam)).toBe(
      `${bothHi}। यह काफ़ी लगता है, लेकिन सिमुलेशन में सबसे भीड़ वाली जगह, Entrance 1 (west side), पर 8 लोग प्रति m² (दबने का जोखिम 5 से शुरू)।`,
    )
    for (const gate of [
      'The 2 gates are 6 m wide in all: about 492 people a minute (the Green Guide rate)',
      'The 2 gates let in about 300 people a minute in all (checked or metered, our assumption)',
      'Main gate lets in about 60 people a minute (checked or metered, our assumption)',
    ])
      expect(causeInHindi(`${gate}, against 500 at the peak: 250 arriving and 250 leaving the same way`)).toMatch(/500 लोग प्रति मिनट: 250 आते हैं और 250 इसी रास्ते से निकलते हैं$/)
    expect(causeInHindi('Something new')).toBe('Something new')
  })

  it('the Hindi annexure has no English cause and reads its times with से … तक', () => {
    const hi = annexureText(planFor(), pushkarTemple, kartikPurnimaMorning, metrics, 'the sanctum', 'hi')
    const capacity = hi.sections[0].items.find((i) => i.num === '1.4')!.lines!
    expect(capacity.join(' ')).not.toMatch(/At the peak/)
    expect(capacity.join(' ')).toContain('सबसे व्यस्त समय में लगभग 168')
    const flow = hi.sections[4].items.find((i) => i.num === '5.6')!.lines!
    for (const l of flow) expect(l).not.toMatch(/^\S+( [AP]M)? to /)
  })
})
