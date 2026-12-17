import { describe, expect, it } from 'vitest'
import type { AlertCard } from '../sim/alerts'
import { alertMessage, alertWords, checkLine } from './alertText'

const card: AlertCard = { id: 'gate-steps', name: 'Main steps', at: { x: 0, y: 0 }, hold: 'Parking ground', check: 'ok', crush: [98.8, 35.1] }
const place = { place: 'Brahma Temple', start: '05:00' }

describe('crowd alert words (B53)', () => {
  it('writes the WhatsApp text with all three groups and the link, in both languages', () => {
    const en = alertMessage(place, card, 0, 'https://x.example/go#v=abc', 'en')
    for (const part of ['Brahma Temple: Crowd at Main steps.', 'Not left yet: Do not set out now.', 'On the way: Wait at Parking ground;', 'At the place: Do not push.', 'https://x.example/go#v=abc'])
      expect(en).toContain(part)
    const hi = alertMessage(place, card, 0, 'https://x.example/go#v=abc', 'hi')
    for (const part of ['अभी निकले नहीं:', 'रास्ते में:', 'वहाँ पहुँचे हुए:', 'https://x.example/go#v=abc']) expect(hi).toContain(part)
    // Only the organiser's own names stay in English.
    expect(hi.replace(/https:\S+|Brahma Temple|Main steps|Parking ground|[AP]M/g, '')).not.toMatch(/[A-Za-z]{2,}/)
  })

  it('gives a time only when the card has one, and the other gates when it has them', () => {
    expect(alertWords({ ...card, comeAfterMin: 90 }, '05:00', 'en').notLeft).toBe('Please come after 6:30 AM.')
    expect(alertWords({ ...card, hold: undefined, use: 'East gate', leave: '' }, '05:00', 'en')).toMatchObject({ onTheWay: 'Go in by East gate.', here: 'Do not push. Leave by another way out.' })
  })

  it('never passes on a diversion that packs another place', () => {
    const bad: AlertCard = { ...card, hold: undefined, use: 'East gate', check: 'newCrush', newAt: 'East gate' }
    expect(alertWords(bad, '05:00', 'en').onTheWay).toBe('Follow the volunteers.')
    expect(checkLine(bad, 'en')).toContain('would pack East gate')
  })

  it('says what the check found, and nothing for "full"', () => {
    expect(checkLine(card, 'en')).toBe('Checked: cuts time at crush risk from 99 to 35 min (estimate).')
    expect(checkLine({ ...card, check: 'noGain', crush: [39.5, 39] }, 'en')).toContain('does not cut')
    expect(checkLine({ ...card, id: 'full' }, 'en')).toBe('')
  })
})
