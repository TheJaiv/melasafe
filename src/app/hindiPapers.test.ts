import { describe, expect, it } from 'vitest'
import { kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import { newYearEvening, shantiVihar } from '../shared/society'
import { DEFAULT_SIM_OPTIONS, type Layout, type Scenario } from '../shared/types'
import { runSimulation } from '../sim/engine'
import { buildEventPlan } from '../sim/eventPlan'
import { annexureText } from './annexureText'
import { nearestLabel } from './eventPlanView'
import { barricadeInHindi, fixInHindi, timelineInHindi } from './hindi'
import { EMPTY_APPLICANT, permissionLetterText } from './permissionLetterText'
import { bannerPages, formatEventDate, guestMessage, planLists, volunteerCards } from './printText'

// B47: one Hindi switch for every paper. In Hindi, no paper may carry an English sentence: what is left in Latin
// letters must be a name (the organiser's labels, the event, the roads, the works cited), an id (V1, B2) or a unit.
const WORKS = [
  'Managing Crowds at Events and Venues of Mass Gathering',
  'UK Guide to Safety at Sports Grounds',
  'J. Fruin, Pedestrian Planning and Design',
  'G. Keith Still',
  'Weidmann',
  'ETH Zürich',
  'Green Guide',
  'Full planner',
  'MelaSafe',
  'NDMA',
  'CCTV',
  'QR',
]

function englishLeft(text: string, layout: Layout, scenario: Scenario): string[] {
  const names = [
    ...WORKS,
    layout.name,
    scenario.name,
    ...layout.elements.map((e) => e.label ?? ''),
    ...layout.roads.segments.map((s) => s.name ?? ''),
  ]
    .filter((x) => x.length > 0)
    .sort((a, b) => b.length - a.length)
  let t = text
  // Names first, longest first; a place's name may have its first letter lowered ("the main gate").
  for (const n of names) {
    t = t.split(n).join(' ')
    t = t.split(n.charAt(0).toLowerCase() + n.slice(1)).join(' ')
    t = t.split(n.charAt(0).toUpperCase() + n.slice(1)).join(' ')
  }
  t = t.replace(/\b[A-Z]{1,2}\d+\b/g, ' ').replace(/\b(AM|PM)\b/g, ' ').replace(/m²/g, ' ')
  return [...new Set(t.match(/[A-Za-z]{2,}/g) ?? [])]
}

const CASES: [Layout, Scenario][] = [
  [shantiVihar, newYearEvening],
  [pushkarTemple, kartikPurnimaMorning],
]

describe('Hindi papers have no English sentence (B47)', () => {
  for (const [layout, scenario] of CASES) {
    it(`${layout.name}: annexure, letter, cards, banners, plan lists and the WhatsApp message`, () => {
      const result = runSimulation(layout, scenario, { ...DEFAULT_SIM_OPTIONS, frameEverySec: 10 })
      const plan = buildEventPlan(layout, scenario, result)
      const near = nearestLabel(layout, result.metrics.peakDensityAt)
      const date = formatEventDate('2026-12-31', 'hi')
      expect(date).toBe('गुरुवार, 31 दिसंबर 2026')
      for (const quick of [false, true]) {
        const ax = annexureText(plan, layout, scenario, result.metrics, near, 'hi', date, { quick })
        const letter = permissionLetterText(plan, layout, scenario, result.metrics, near, 'hi', date, { quick }, EMPTY_APPLICANT)
        const lists = planLists(plan, layout, scenario, undefined, 'hi')
        const cards = volunteerCards(plan, layout, scenario, null, 'hi')
        const banners = bannerPages(plan, layout, null, 'hi')
        const papers = [
          ax.title,
          ax.intro,
          ax.toFill,
          ...ax.sections.flatMap((s) => [s.title, s.rest ?? '', ...s.items.flatMap((i) => [i.title, ...(i.lines ?? [])])]),
          ax.assumptionsTitle,
          ...ax.assumptions,
          ax.footer,
          letter.subject,
          letter.opening,
          ...letter.blocks.flatMap((b) => [b.title, ...b.lines]),
          letter.undertaking,
          ...letter.enclosures,
          ...letter.signature,
          letter.footer,
          ...Object.values(lists).flat(),
          ...cards.flatMap((c) => [c.place, c.duty, c.window, c.stop?.rule ?? '', ...(c.stop?.lines ?? [])]),
          ...banners.flatMap((b) => [b.text, b.place]),
          guestMessage(plan, layout, scenario, null, date, result.metrics, 'hi'),
        ]
        const left = papers.flatMap((p) => englishLeft(p, layout, scenario).map((w) => `${w} in: ${p}`))
        expect(left).toEqual([])
      }
    }, 120_000)
  }
})

describe('the planner sentences in Hindi (B47)', () => {
  it('translates every Fix it change', () => {
    const fixes = [
      'Widen the Main gate from 4 m to 8 m',
      'Make the Main gate entry only, and add a separate exit gate 12 m beside it',
      'Add an exit gate on the north wall',
      'Put a barrier along Temple Road in front of the Main gate, to keep the queue off the road',
      'Move the Drop-off 40 m east along Temple Road',
      'Move the Parking A 50 m closer to the Main gate',
      'Move the Parking A 50 m further from the Main gate',
      'Make Temple Road one-way towards the south',
      'Close one lane of Temple Road, from 2 lanes to 1',
      'Close Temple Road to cars and set people down at a shuttle stop 300 m from the Main gate',
      'Let 120 people a minute through the Main gate, with volunteers at the gate',
      'Hold people on the open ground west of Main steps (about 1,200 m²), and let in 200 every 5 minutes',
      'Hold people in a pen of about 400 m² before the entrance, and let in 200 every 5 minutes',
      'Let people in over 3 hours, in steady waves, instead of a 24 minute rush',
      'Let people in over 90 minutes, in steady waves, instead of 60 minutes',
    ]
    const names = ['Main gate', 'Temple Road', 'Drop-off', 'Parking A', 'Main steps']
    for (const f of fixes) {
      let hi = fixInHindi(f)
      expect(hi, f).not.toBe(f)
      for (const n of names) hi = hi.split(n).join('')
      expect(hi.replace(/m²/g, '').match(/[A-Za-z]{2,}/g), f).toBeNull()
    }
  })

  it('translates the timeline and the checked barricades', () => {
    expect(timelineInHindi('Busiest arrivals: about 839 people in 5 minutes')).toBe('सबसे ज़्यादा लोग आते हैं: 5 मिनट में लगभग 839 लोग')
    expect(timelineInHindi('Every volunteer in their place')).toBe('हर स्वयंसेवक अपनी जगह पर हो')
    expect(timelineInHindi('Crowded near Main gate: keep people moving and watch the gate')).toBe('Main gate के पास भीड़: लोगों को चलते रहने दें और द्वार पर नज़र रखें')
    expect(timelineInHindi('The place full at 1,200 people: shut the gates and turn people back on the approach roads')).toMatch(/^स्थान 1,200 लोगों पर भर गया/)
    expect(
      barricadeInHindi(
        'Keeps people coming in apart from people leaving Checked in the simulator: with these in place the crowd spends 3 minutes at crush risk, against 12 minutes without.',
      ),
    ).toBe('आने वालों को जाने वालों से अलग रखता है। सिमुलेटर में जाँचा: इनके साथ भीड़ 3 मिनट दबने के जोखिम में रहती है, इनके बिना 12 मिनट।')
  })
})
