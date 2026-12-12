import { describe, expect, it } from 'vitest'
import { newYearEvening, shantiVihar } from '../shared/society'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from '../sim/engine'
import { buildEventPlan } from '../sim/eventPlan'
import { nearestLabel } from './eventPlanView'
import { BLANK, EMPTY_APPLICANT, permissionLetterText, type Applicant } from './permissionLetterText'
import { encodePlan, planPayload } from './planLink'

// C17: the police application letter, drafted from the plan; the organiser's own details stay in the browser.
const result = runSimulation(shantiVihar, newYearEvening, { ...DEFAULT_SIM_OPTIONS, frameEverySec: 10 })
const plan = { ...buildEventPlan(shantiVihar, newYearEvening, result), safeLimit: 1400, safeLimitRange: { low: 1300, high: 1500 } }
const near = nearestLabel(shantiVihar, result.metrics.peakDensityAt)
const letter = (applicant: Applicant, language: 'en' | 'hi' = 'en', date = 'Wednesday, 31 December 2026') =>
  permissionLetterText(plan, shantiVihar, newYearEvening, result.metrics, near, language, date, {}, applicant)
const flat = (l: ReturnType<typeof letter>) =>
  [l.from, l.date, l.to, l.subject, l.opening, l.blocks.flatMap((b) => [b.title, ...b.lines]), l.undertaking, l.enclosures, l.signature].flat().join('\n')

const typed: Applicant = {
  officer: 'dcp',
  office: 'Zxq Nagar police station',
  name: 'Qwerty Applicantname',
  organisation: 'Shanti Vihar Zxq Welfare Association',
  phone: '98765 43210',
  address: '12 Zxq Lane, Flat 4B',
  loudspeaker: 'yes',
  loudspeakerHours: '7 PM to 9.30 PM',
  firstAid: 'Zxq clinic first-aid desk at the lawn',
  fire: 'Six Zxq extinguishers',
  security: 'Zxq Guards Pvt Ltd, licence 123',
}

describe('the police permission letter (C17)', () => {
  it('is addressed, has its subject and is filled from the plan', () => {
    const l = letter(typed)
    expect(l.to).toEqual(['The Deputy Commissioner of Police (DCP)', 'Zxq Nagar police station'])
    expect(l.subject).toBe(`Subject: Application for permission to hold ${newYearEvening.name} at ${shantiVihar.name} on Wednesday, 31 December 2026`)
    const text = flat(l)
    expect(text).toContain('Claimed: 920 people')
    expect(text).toContain('Parking: 2 lots hold 70 cars') // A33's main cause, through the annexure
    expect(text).toMatch(/m wide/) // entries and exits with widths
    expect(l.undertaking).toContain('about 1,300 to 1,500 people')
    // The crowd fits (Tight only for the parking): approve the claim with conditions, the parking first.
    const rec = l.blocks.find((b) => b.title.startsWith('Recommendation'))!.lines
    expect(rec[0]).toBe('Approve 920 people as planned, with these conditions:')
    expect(rec[1]).toMatch(/^Parking: no more than 70 cars/)
    expect(text).toContain('7 PM to 9.30 PM')
    expect(text).toContain('Zxq Guards Pvt Ltd, licence 123')
  })

  it('prints blank lines for everything the organiser did not type, and invents nothing', () => {
    const l = letter(EMPTY_APPLICANT, 'en', '')
    expect(l.from).toEqual([BLANK, BLANK, BLANK, BLANK])
    expect(l.to[1]).toBe(BLANK)
    expect(l.subject.endsWith(`on ${BLANK}`)).toBe(true)
    expect(l.opening).toContain(`I, ${BLANK}, on behalf of ${BLANK}`)
    for (const title of ['First aid', 'Fire safety', 'Security agency']) expect(l.blocks.find((b) => b.title === title)?.lines).toEqual([BLANK])
    expect(l.blocks.find((b) => b.title === 'Loudspeaker')?.lines[0]).toContain(`Yes / No: ${BLANK}`)
  })

  it('is written in Hindi too', () => {
    const l = letter(typed, 'hi')
    expect(l.toTitle).toBe('सेवा में')
    expect(l.to[0]).toBe('पुलिस उपायुक्त (DCP)')
    expect(l.subject).toMatch(/^विषय: /)
    expect(l.undertaking).toContain('लगभग 1,300 से 1,500 लोगों की सुरक्षित सीमा')
  })

  it('nothing the organiser types reaches the plan link or the plan file', async () => {
    expect(flat(letter(typed))).toContain('Qwerty Applicantname')
    const payload = planPayload(shantiVihar, newYearEvening, { demo: 'society' }, { date: '2026-12-31' })
    const file = JSON.stringify(payload)
    const code = await encodePlan(payload)
    for (const value of Object.values(typed).filter((v) => v.length > 3)) {
      expect(file).not.toContain(value)
      expect(code).not.toContain(value)
    }
    expect(file).not.toMatch(/Zxq|Qwerty|98765/)
  })
})
