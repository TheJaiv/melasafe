import { describe, expect, it } from 'vitest'
import type { VisitorPayload } from '../app/visitorLink'
import { visitorTexts } from '../app/visitorText'
import { dateInEnglish, directionsUrl, inviteText, minutesIn, nearestWayOut, nowLine, wayOutLine } from './visitorLines'

// Shaped like the Pushkar demo's visitor link (A43).
const p: VisitorPayload = {
  v: 1,
  kind: 'visitor',
  event: 'Kartik Purnima morning',
  place: 'Brahma Temple, Pushkar Mela',
  date: '2026-12-20',
  start: '05:00',
  origin: { lat: 26.487353, lng: 74.548831 },
  spot: [[{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }]],
  from: [],
  dropoffs: [{ name: 'Drop-off on the temple road', at: { x: -30, y: 15 } }],
  exits: [{ name: 'Back lane', at: { x: 200, y: 0 } }],
  endMin: 150,
  levels: [0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  busy: { fromMin: 51, toMin: 150, crush: true },
  quiet: [{ fromMin: 0, toMin: 30 }],
  waysIn: [{ name: 'Main steps (north)', at: { x: 6, y: 16 }, share: 1 }],
  parking: [{ name: 'Parking ground', at: { x: -95, y: -10 }, capacity: 200, fullAtMin: 102 }],
  carsWithoutSpace: 66,
  posts: [{ id: 'V2', name: 'Parking ground', at: { x: -95, y: -29 }, duty: '' }],
  meetAt: 'V2',
}

describe('the visitor page (D09)', () => {
  it('heading: the date as the papers write it', () => {
    expect(dateInEnglish('2026-12-20')).toBe('Sunday, 20 December 2026')
    expect(dateInEnglish('2026-02-30')).toBe('')
    expect(dateInEnglish(undefined)).toBe('')
    expect(visitorTexts(p, dateInEnglish(p.date), 'en').when).toBe('Sunday, 20 December 2026, from 5:00 AM')
  })

  it('When to come: "Right now" only on the event day, inside the plan\'s hours, and always "expected"', () => {
    expect(minutesIn(p, new Date(2026, 11, 20, 6, 10))).toBe(70)
    expect(nowLine(p, new Date(2026, 11, 20, 5, 5), 'en')).toBe('Right now (expected): comfortable.')
    expect(nowLine(p, new Date(2026, 11, 20, 6, 10), 'en')).toBe('Right now (expected): packed. Wait before you go in.')
    expect(nowLine(p, new Date(2026, 11, 20, 6, 10), 'hi')).toMatch(/^अभी \(अनुमान\): /)
    expect(nowLine(p, new Date(2026, 11, 19, 6, 10), 'en')).toBeNull() // the day before
    expect(nowLine(p, new Date(2026, 11, 20, 4, 50), 'en')).toBeNull() // before the start
    expect(nowLine(p, new Date(2026, 11, 20, 7, 40), 'en')).toBeNull() // past what the plan knows
    expect(nowLine({ ...p, date: undefined }, new Date(2026, 11, 20, 6, 10), 'en')).toBeNull()
  })

  it('Getting there: a line for each way in, parking and drop-off, and the share-an-auto invite', () => {
    expect(visitorTexts(p, '', 'en').there).toHaveLength(4) // way in, parking, drop-off, the cars line
    expect(inviteText(p, 'Sunday, 20 December 2026', 'en')).toBe(
      "I'm going to Kartik Purnima morning, Brahma Temple, Pushkar Mela on Sunday, 20 December 2026. Shall we share an auto? It should be calmer before 5:30 AM, so shall we get there by then?",
    )
    expect(inviteText({ ...p, quiet: [] }, '', 'hi')).toBe('मैं Kartik Purnima morning, Brahma Temple, Pushkar Mela जा रहा/रही हूँ। एक ऑटो में साथ चलें?')
    expect(directionsUrl({ lat: 26.5, lng: 74.55 })).toBe('https://www.google.com/maps/dir/?api=1&destination=26.5,74.55')
  })

  it('Map: the nearest way in or out from where the phone is', () => {
    const near = nearestWayOut(p, { lat: 26.487353 + 0.0006, lng: 74.548831 }) // about 66 m north of the origin
    expect(near?.name).toBe('Main steps (north)')
    expect(wayOutLine(near!, 'en')).toMatch(/^Nearest way out: Main steps \(north\), \d+ m$/)
    expect(wayOutLine({ name: 'x', at: { x: 0, y: 0 }, metres: 9000 }, 'en')).toBe('You are far from the event for now.')
    expect(nearestWayOut({ ...p, waysIn: [], exits: [] }, p.origin)).toBeNull()
  })

  it('If you are lost: the meeting point, or nothing made up when the organiser gave nothing', () => {
    expect(visitorTexts(p, '', 'en').help).toEqual(['If you are lost: meet at volunteer post V2, Parking ground.'])
    expect(visitorTexts({ ...p, meetAt: undefined }, '', 'en').help).toEqual([])
  })
})
