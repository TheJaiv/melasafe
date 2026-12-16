import { describe, expect, it, vi } from 'vitest'
import { findPlaces, photonUrl, rankPhoton, wordFit } from './fuzzyPlaces'

/** A row as Photon gives it. Names and towns below are from its answers of 16 Dec 2026, in its order. */
const row = (name: string, city: string, state: string, osm_key = 'amenity', countrycode = 'IN') => ({
  properties: { name, city, state, osm_key, countrycode },
  geometry: { coordinates: [74.5, 26.4] },
})
const rank = (query: string, ...features: unknown[]) => rankPhoton({ features }, query).map((p) => p.name)

describe('wordFit', () => {
  it('forgives wrong, missing and swapped letters, and no more', () => {
    expect(wordFit('pushkar', 'pushkar')).toBe(1)
    expect(wordFit('tempel', 'temple')).toBeCloseTo(5 / 6)
    expect(wordFit('pushkr', 'pushkar')).toBeCloseTo(6 / 7)
    expect(wordFit('raja', 'rajasthan')).toBeLessThan(0.5)
  })
})

describe('rankPhoton', () => {
  it('puts the temple in the town that was typed before its namesakes elsewhere', () => {
    expect(
      rank(
        'Jaganath Tempel Puri',
        row('jaganath temple', 'Mogra', 'West Bengal', 'leisure'),
        row('Sri Jaganath Temple', 'Gopalput', 'Odisha'),
        row('Puri jagannath temple', 'Hyderabad', 'Telangana'),
        row('Jagannath Temple', 'Puri', 'Odisha'),
      )[0],
    ).toBe('Jagannath Temple, Puri, Odisha')
  })

  it('finds a misspelt place, knows mandir is temple, and puts the place before its bus stop and a shop', () => {
    const names = rank(
      'Sidhivinayak Mandir Mumbai',
      row('Shree Sidhivinayak Fruit & Vegitable Centre', 'Mumbai', 'Maharashtra', 'shop'),
      row('Siddhivinayak Mandir', 'Mumbai', 'Maharashtra', 'highway'),
      row('Siddhivinayak Temple', 'Mumbai', 'Maharashtra'),
    )
    expect(names.slice(0, 2)).toEqual(['Siddhivinayak Temple, Mumbai, Maharashtra', 'Siddhivinayak Mandir, Mumbai, Maharashtra'])
    expect(rank('Chinaswamy Stadum Bangalore', row('M Chinnaswamy Stadium', 'Bengaluru', 'Karnataka'))).toHaveLength(1)
  })

  it('offers nothing rather than a poor guess, a place abroad or a broken row', () => {
    expect(rank('Lalbagcha Raja', row('Lalbagh', 'Nathdwara', 'Rajasthan'), row('Dr.Sunil Rajan', 'Indore', 'Madhya Pradesh'))).toEqual([])
    expect(rank('Temple', row('Temple', 'Lahore', 'Punjab', 'amenity', 'PK'), null, { properties: { name: 'Temple', countrycode: 'IN' } })).toEqual([])
    for (const junk of [null, 'x', {}, { features: 'x' }]) expect(rankPhoton(junk, 'Temple')).toEqual([])
  })

  it('lists a place once and at most five', () => {
    expect(rank('Ram Temple', row('Ram Temple', 'Pune', 'Maharashtra'), row('Ram Temple', 'Pune', 'Maharashtra'))).toHaveLength(1)
    expect(rank('Ram Temple', ...'abcdefgh'.split('').map((c) => row('Ram Temple', c, 'Maharashtra')))).toHaveLength(5)
  })

  it('encodes what was typed', () => {
    expect(new URL(photonUrl('Ram & Sita ghat')).searchParams.get('q')).toBe('Ram & Sita ghat')
  })
})

describe('findPlaces', () => {
  const place = { name: 'Here', lat: 1, lng: 2 }
  const none = () => Promise.resolve([])
  const fails = () => Promise.reject(new Error('down'))

  it('does not ask for other spellings when the name is right', async () => {
    const fuzzy = vi.fn(none)
    expect(await findPlaces('Pushkar', async () => [place], fuzzy)).toEqual({ places: [place] })
    expect(fuzzy).not.toHaveBeenCalled()
  })

  it('then the nearest spellings, then without the last word', async () => {
    expect(await findPlaces('Pushkr fair', none, async () => [place])).toEqual({ places: [place], close: true })
    const exact = async (q: string) => (q === 'Rajputana hostel' ? [place] : [])
    expect(await findPlaces('Rajputana hostel gate', exact, none)).toEqual({ places: [place], instead: 'Rajputana hostel' })
    expect(await findPlaces('Nowhere', none, none)).toEqual({ places: [] })
  })

  it('works when either search is down, and says so only when neither can answer', async () => {
    expect(await findPlaces('Pushkar', fails, async () => [place])).toEqual({ places: [place], close: true })
    expect(await findPlaces('Nowhere', none, fails)).toEqual({ places: [] })
    await expect(findPlaces('Pushkar', fails, fails)).rejects.toThrow('down')
    await expect(findPlaces('Pushkar', fails, none)).rejects.toThrow('down')
  })
})
