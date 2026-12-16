import { describe, expect, it } from 'vitest'
import type { VisitorPayload } from './visitorLink'
import { visitorMessage, visitorTexts } from './visitorText'

// Shaped like the Pushkar demo's visitor link (A43).
const pushkar: VisitorPayload = {
  v: 1,
  kind: 'visitor',
  event: 'Kartik Purnima morning',
  place: 'Brahma Temple, Pushkar Mela',
  date: '2026-12-20',
  start: '05:00',
  origin: { lat: 26.487353, lng: 74.548831 },
  spot: [[{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }]],
  from: [{ name: 'From the parking ground', at: { x: -65, y: -20 } }],
  dropoffs: [{ name: 'Drop-off on the temple road', at: { x: -30, y: 15 } }],
  exits: [],
  endMin: 150,
  levels: [0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  busy: { fromMin: 51, toMin: 150, crush: true },
  quiet: [{ fromMin: 0, toMin: 30 }],
  waysIn: [{ name: 'Main steps (north)', at: { x: 6, y: 16 }, share: 1, busiest: { fromMin: 80, toMin: 90 } }],
  parking: [{ name: 'Parking ground', at: { x: -95, y: -10 }, capacity: 200, fullAtMin: 102 }],
  carsWithoutSpace: 66,
  posts: [
    { id: 'V1', name: 'Main steps (north)', at: { x: 6, y: 16 }, duty: '' },
    { id: 'V2', name: 'Parking ground', at: { x: -95, y: -29 }, duty: '' },
  ],
  postsTime: { fromMin: 49, toMin: 150 },
  meetAt: 'V2',
  helpline: '1800 180 1234',
  wear: 'orange caps',
}

describe('visitor texts (B52)', () => {
  it('says when to come as the result page does, and that it is expected', () => {
    const t = visitorTexts(pushkar, 'Sunday, 20 December 2026', 'en')
    expect(t.when).toBe('Sunday, 20 December 2026, from 5:00 AM')
    expect(t.come[0]).toBe('Packed 5:51 to 7:30 AM (expected).')
    expect(t.come[1]).toBe('Calmer before 5:30 AM: come then.')
    expect(t.come.join(' ')).not.toMatch(/after 7:30/)
  })

  it('gives the way in, parking, drop-off, the cars that will not fit, and help', () => {
    const t = visitorTexts(pushkar, '', 'en')
    expect(t.when).toBe('From 5:00 AM')
    expect(t.there).toEqual([
      'Way in: Main steps (north), busiest 6:20 to 6:30 AM.',
      'Parking: Parking ground, 200 cars, expected full by 6:42 AM.',
      'Auto or car drop-off: Drop-off on the temple road.',
      'About 66 cars will not find parking. Come 3 or 4 to an auto or a car.',
    ])
    expect(t.help).toEqual(['If you are lost: meet at volunteer post V2, Parking ground.', 'Volunteers wear: orange caps.', 'Helpline: 1800 180 1234'])
  })

  it('leaves out what the organiser did not give, and the share of a single way in', () => {
    const bare = { ...pushkar, helpline: undefined, wear: undefined, meetAt: undefined, carsWithoutSpace: 0 }
    const t = visitorTexts(bare, '', 'en')
    expect(t.help).toEqual([])
    expect(t.there.join(' ')).not.toMatch(/%|will not find/)
  })

  it('names unnamed places, gives shares when there are two ways in, and handles a calm event', () => {
    const calm: VisitorPayload = {
      ...pushkar,
      busy: undefined,
      quiet: [],
      waysIn: [
        { name: '', at: { x: 0, y: 0 }, share: 0.6 },
        { name: 'Back gate', at: { x: 1, y: 1 }, share: 0.4 },
      ],
    }
    const t = visitorTexts(calm, '', 'en')
    expect(t.come).toEqual(['It is not expected to get crowded.'])
    expect(t.there.slice(0, 2)).toEqual(['Way in: Way in 1 (60% of people).', 'Way in: Back gate (40% of people).'])
  })

  it('in Hindi, has no English sentence: only names, ids, times and the phone number', () => {
    const t = visitorTexts(pushkar, 'रविवार, 20 दिसंबर 2026', 'hi')
    const all = [t.when, ...t.come, ...t.there, ...t.help, t.note].join(' ')
    const names = [pushkar.event, pushkar.place, 'Main steps (north)', 'Parking ground', 'Drop-off on the temple road', 'orange caps']
    let left = all
    for (const x of names) left = left.split(x).join(' ')
    left = left.replace(/\bV\d+\b/g, ' ').replace(/\b(AM|PM)\b/g, ' ')
    expect(left.match(/[A-Za-z]{2,}/g) ?? []).toEqual([])
    expect(t.come[0]).toBe('5:51 से 7:30 AM तक बहुत ज़्यादा भीड़ (अनुमान)।')
  })

  it('makes one WhatsApp message with the link and the forecast note', () => {
    const t = visitorTexts(pushkar, 'Sunday, 20 December 2026', 'en')
    const m = visitorMessage(t, 'https://melasafe.example/go#v=abc', 'en')
    expect(m.startsWith('Kartik Purnima morning, Brahma Temple, Pushkar Mela\nSunday, 20 December 2026, from 5:00 AM\n\nWhen to come\nPacked')).toBe(true)
    expect(m).toContain('Map, times and directions: https://melasafe.example/go#v=abc')
    expect(m.endsWith("not live.")).toBe(true)
    const none = visitorMessage({ ...t, help: [] }, 'x', 'en')
    expect(none).not.toContain('If you need help')
  })
})
