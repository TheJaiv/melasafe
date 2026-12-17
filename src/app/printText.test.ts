import { describe, expect, it } from 'vitest'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { EventPlan, SafetyPlan } from '../shared/types'
import { parsePlan } from './plan'
import {
  bannerPages,
  eventStart,
  formatEventDate,
  guestMessage,
  mapHeightMm,
  mapPins,
  planLists,
  timelineWindow,
  volunteerCards,
  whatsappUrl,
} from './printText'

const plan: EventPlan = {
  verdict: 'unsafe',
  expectedPeople: 1000,
  safeLimit: 800,
  parking: [
    { lotId: 'parking-b', label: 'Parking B', capacity: 40, carsParked: 40, fillOrder: 2, fullAtMin: 50 },
    { lotId: 'parking-a', label: 'Parking A', capacity: 30, carsParked: 30, fillOrder: 1, fullAtMin: 20 },
  ],
  overflowCars: 50,
  signs: [
    { id: 'S1', p: { x: 40, y: -89 }, headingDeg: 0, arrow: 'straight', audience: 'walk', kind: 'event', label: 'Event lawn' },
    { id: 'S2', p: { x: 40, y: -89 }, headingDeg: 270, arrow: 'left', audience: 'drive', kind: 'parking', label: 'Parking A' },
    { id: 'S3', p: { x: 40, y: -89 }, headingDeg: 90, arrow: 'right', audience: 'walk', kind: 'exit', label: 'Exit' },
  ],
  barricades: [{ id: 'B1', points: [{ x: 40, y: -90 }, { x: 40, y: -75 }], kind: 'split', reason: 'Keeps people coming in apart from people leaving' }],
  posts: [
    { id: 'V1', p: { x: 40, y: -90 }, people: 2, duty: 'Keep people moving, one way in and one way out' },
    { id: 'V2', p: { x: 70, y: -81 }, people: 1, duty: 'Close Parking A when full and send cars to Parking B' },
  ],
  timeline: [
    { atMin: 0, untilMin: 45, text: 'Guests arrive' },
    { atMin: 20, text: 'Parking A full: send cars to Parking B' },
    { atMin: 80, text: 'Everyone is in' },
  ],
}
const scenario = newYearEvening // starts 19:00
const hindi: SafetyPlan = {
  language: 'hi',
  summary: 's',
  changes: [],
  volunteerSpots: [],
  announcements: [],
  model: 'm',
  signTexts: [
    { id: 'S1', text: 'कार्यक्रम स्थल' },
    { id: 'S2', text: 'पार्किंग A' },
  ],
  postCards: [{ id: 'V1', text: 'द्वार पर लोगों को चलते रखें' }],
  guestMessage: '  नमस्ते, शाम 7 बजे आइए।  ',
}

describe('whatsappUrl', () => {
  it('puts the whole message, encoded, after wa.me/?text=', () => {
    const text = 'New Year & fun: 7:00 PM\nBring "friends" — नमस्ते'
    const url = whatsappUrl(text)
    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    expect(url).toBe('https://wa.me/?text=' + encodeURIComponent(text))
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe(text)
  })
})

describe('eventStart and formatEventDate', () => {
  it('shows the run start as a clock time', () => {
    expect(eventStart(scenario)).toBe('7:00 PM')
    expect(eventStart({ ...scenario, startClock: undefined })).toBe('6:00 PM')
  })
  it('writes an ISO date in words and ignores anything else', () => {
    expect(formatEventDate('2026-12-31')).toBe('Thursday, 31 December 2026')
    expect(formatEventDate('')).toBe('')
    expect(formatEventDate('not a date')).toBe('')
  })
})

describe('guestMessage', () => {
  const text = guestMessage(plan, shantiVihar, scenario)

  it('names the event, the start time, the gate and the lots in the order cars are sent', () => {
    expect(text).toContain('New Year evening')
    expect(text).toContain('7:00 PM')
    expect(text).toContain('main gate')
    expect(text.indexOf('Parking A')).toBeGreaterThan(-1)
    expect(text.indexOf('Parking A')).toBeLessThan(text.indexOf('Parking B'))
  })
  it('says what to do when every lot is full, without inventing numbers', () => {
    expect(text).toMatch(/full/i)
    expect(text).toMatch(/share|auto|walk/i)
    expect(text.match(/\d+/g)).toEqual(['7', '00']) // only the start time
  })
  it('adds the date when one is given', () => {
    expect(guestMessage(plan, shantiVihar, scenario, null, 'Thursday, 31 December 2026')).toContain('Thursday, 31 December 2026')
  })
  it('uses the written guest message (trimmed) when there is one, and the template when it is blank', () => {
    expect(guestMessage(plan, shantiVihar, scenario, hindi)).toBe('नमस्ते, शाम 7 बजे आइए।')
    expect(guestMessage(plan, shantiVihar, scenario, { ...hindi, guestMessage: '   ' })).toBe(text)
  })
  it('copes with a layout that has no gate and no parking', () => {
    const bare = guestMessage({ ...plan, parking: [], overflowCars: 0 }, { ...shantiVihar, elements: [] }, scenario)
    expect(bare).toContain('7:00 PM')
    expect(bare).not.toContain('undefined')
  })
})

describe('bannerPages', () => {
  it('uses the label and no English line when there is no written plan or it is English', () => {
    const pages = bannerPages(plan, shantiVihar, null)
    expect(pages.map((b) => [b.id, b.text, b.english, b.arrow])).toEqual([
      ['S1', 'Event lawn', undefined, 'straight'],
      ['S2', 'Parking A', undefined, 'left'],
      ['S3', 'Exit', undefined, 'right'],
    ])
    expect(bannerPages(plan, shantiVihar, { ...hindi, language: 'en' }).every((b) => b.english === undefined)).toBe(true)
  })
  it('puts the written text first and the English label under it when the language is not English', () => {
    const pages = bannerPages(plan, shantiVihar, hindi)
    expect(pages[0]).toMatchObject({ text: 'कार्यक्रम स्थल', english: 'Event lawn' })
    expect(pages[1]).toMatchObject({ text: 'पार्किंग A', english: 'Parking A' })
    // no text written for S3: the English label stands alone, not twice
    expect(pages[2]).toMatchObject({ text: 'Exit', english: undefined })
  })
  it('says where each banner goes, and who it is for', () => {
    const [first, second] = bannerPages(plan, shantiVihar, null)
    expect(first.place).toMatch(/gate/i)
    expect(first.audience).toBe('walk')
    expect(second.audience).toBe('drive')
  })
})

describe('timelineWindow', () => {
  it('runs from the first item to the last, as clock times', () => {
    expect(timelineWindow(plan.timeline, '19:00')).toBe('7:00 PM to 8:20 PM')
  })
  it('uses the end of a ranged item when it is the latest', () => {
    expect(timelineWindow([{ atMin: 0, untilMin: 120, text: 'x' }, { atMin: 30, text: 'y' }], '19:00')).toBe('7:00 PM to 9:00 PM')
  })
  it('is empty for an empty timeline', () => {
    expect(timelineWindow([], '19:00')).toBe('')
  })
})

describe('volunteerCards', () => {
  it('gives id, people, place, duty and the time window for each post', () => {
    const cards = volunteerCards(plan, shantiVihar, scenario, null)
    expect(cards).toHaveLength(2)
    expect(cards[0]).toMatchObject({
      id: 'V1',
      people: 2,
      place: 'the main gate',
      duty: 'Keep people moving, one way in and one way out',
      window: '7:00 PM to 8:20 PM',
    })
    expect(cards[1].place).toMatch(/parking a/i)
  })
  it('uses the written duty card when there is one', () => {
    const cards = volunteerCards(plan, shantiVihar, scenario, hindi)
    expect(cards[0].duty).toBe('द्वार पर लोगों को चलते रखें')
    expect(cards[1].duty).toBe('Close Parking A when full and send cars to Parking B')
  })
  it('keeps one shift per post: a written card with its own times is not used (A41)', () => {
    const timed = { ...hindi, postCards: [{ id: 'V1', text: '05:00 - 07:30 द्वार पर रहें' }] }
    for (const language of ['en', 'hi'] as const) {
      const [card] = volunteerCards(plan, shantiVihar, scenario, { ...timed, language }, language)
      expect(card.duty).not.toMatch(/\d{1,2}:\d{2}/)
      expect(card.window).toBeTruthy()
    }
  })
})

describe('the shift on a volunteer card (A41)', () => {
  it('runs until the last people have come, so no check time falls after it', () => {
    // A full place: the timeline ends before the arrivals do.
    const full: EventPlan = { ...plan, timeline: [{ atMin: -30, text: 'Every volunteer in their place' }, { atMin: 20, text: 'Full' }] }
    const late = { ...scenario, arrivalEndMin: 90 }
    expect(volunteerCards(full, shantiVihar, late, null)[0].window).toBe('6:30 PM to 8:30 PM')
  })
})

describe('planLists', () => {
  const lists = planLists(plan, shantiVihar, scenario)

  it('has the five lists, numbered like the map pins', () => {
    expect(lists.parking[0]).toBe('P1 Parking B: 40 of 40 cars, full at 7:50 PM')
    expect(lists.banners[0]).toMatch(/^S1 “Event lawn”, straight on, near the main gate/)
    expect(lists.banners[1]).toMatch(/for cars$/)
    expect(lists.barricades[0]).toMatch(/^B1 Keeps people coming in apart from people leaving/)
    expect(lists.volunteers[0]).toMatch(/^V1 \(2 people\) near the main gate: Keep people moving/)
    expect(lists.volunteers[1]).toMatch(/^V2 \(1 person\)/)
    expect(lists.timeline).toEqual([
      '7:00 PM to 7:45 PM – Guests arrive',
      '7:20 PM – Parking A full: send cars to Parking B',
      '8:20 PM – Everyone is in',
    ])
  })
  it('says how many cars will not fit', () => {
    expect(lists.parking.at(-1)).toMatch(/^50 cars will not fit/)
    expect(planLists({ ...plan, overflowCars: 0 }, shantiVihar, scenario).parking).toHaveLength(2)
  })
  it('says "none" for empty lists', () => {
    const empty = planLists({ ...plan, parking: [], signs: [], barricades: [], posts: [], overflowCars: 0 }, shantiVihar, scenario)
    expect(empty.parking).toEqual(['No parking drawn.'])
    expect(empty.banners).toEqual(['None needed.'])
    expect(empty.barricades).toEqual(['None needed.'])
    expect(empty.volunteers).toEqual(['None needed.'])
  })
})

describe('mapPins', () => {
  it('lists parking, banner, barricade and post pins with the labels the map shows', () => {
    const pins = mapPins(plan, shantiVihar)
    expect(pins.map((p) => p.label)).toEqual(['P1', 'P2', 'S1', 'S2', 'S3', 'B1', 'V1', 'V2'])
    expect(pins.find((p) => p.label === 'S2')).toMatchObject({ kind: 'sign', headingDeg: 270 })
    expect(pins.find((p) => p.label === 'V1')).toMatchObject({ kind: 'post', p: { x: 40, y: -90 } })
    // a lot is pinned at the middle of its polygon
    const a = shantiVihar.elements.find((e) => e.id === 'parking-a')!
    const p2 = pins.find((p) => p.label === 'P2')!
    expect(p2.p.x).toBeCloseTo((Math.min(...a.points.map((q) => q.x)) + Math.max(...a.points.map((q) => q.x))) / 2)
  })
})

describe('parsePlan keeps the event-plan texts', () => {
  const base = { language: 'hi', summary: 'x', changes: [], volunteerSpots: [], announcements: [], model: 'm' }
  it('passes guestMessage, residentMessage, signTexts and postCards through', () => {
    const p = parsePlan({
      ...base,
      guestMessage: 'msg',
      residentMessage: 'res',
      signTexts: [{ id: 'S1', text: 'a' }, { id: 5, text: 'bad' }, { id: 'S2', text: '  ' }],
      postCards: [{ id: 'V1', text: 'duty' }],
    })
    expect(p?.guestMessage).toBe('msg')
    expect(p?.residentMessage).toBe('res')
    expect(p?.signTexts).toEqual([{ id: 'S1', text: 'a' }])
    expect(p?.postCards).toEqual([{ id: 'V1', text: 'duty' }])
  })
  it('leaves them out when the reply has none', () => {
    const p = parsePlan(base)!
    expect('guestMessage' in p || 'signTexts' in p || 'postCards' in p || 'residentMessage' in p).toBe(false)
  })
})

describe('planLists, repeated lines (B39)', () => {
  it('prints signs and barricades that say the same as one line with all their numbers', () => {
    const sign = { ...plan.signs[0], id: 'S1' }
    const bar = { ...plan.barricades[0], id: 'B1', reason: 'Keeps the way clear', points: [] }
    const lists = planLists(
      { ...plan, signs: [sign, { ...sign, id: 'S2' }, { ...sign, id: 'S3', label: 'Exit' }], barricades: [bar, { ...bar, id: 'B2' }] },
      shantiVihar,
      scenario,
    )
    expect(lists.banners).toHaveLength(2)
    expect(lists.banners[0]).toMatch(/^S1, S2 “/)
    expect(lists.banners[1]).toMatch(/^S3 “Exit”/)
    expect(lists.barricades).toEqual(['B1, B2 Keeps the way clear'])
  })
})

describe('mapHeightMm', () => {
  const lists = planLists(plan, shantiVihar, scenario)
  const longLine = 'V9 (2 people) near the main gate: ' + 'keep people moving, one way in and one way out. '.repeat(2)

  it('gives the map a generous height when the lists are short', () => {
    expect(mapHeightMm(lists)).toBeGreaterThan(125)
  })
  it('leaves room for a long verdict and the notes under it', () => {
    expect(mapHeightMm(lists, 'x'.repeat(160), ['y'.repeat(120)])).toBeLessThan(mapHeightMm(lists, 'x'.repeat(40)))
  })
  it('shrinks the map as the lists grow, so the page stays one page, but never below 45 mm', () => {
    const some = { ...lists, volunteers: Array(14).fill(longLine) }
    const lots = { ...lists, volunteers: Array(40).fill(longLine), banners: Array(20).fill(longLine) }
    expect(mapHeightMm(some)).toBeLessThan(125)
    expect(mapHeightMm(lots)).toBeLessThan(mapHeightMm(some))
    expect(mapHeightMm(lots)).toBe(45)
  })
})
