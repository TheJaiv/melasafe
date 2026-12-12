import { describe, expect, it } from 'vitest'
import { toLocal } from '../shared/geo'
import { createThrottle, nominatimUrl, parseNominatim, searchTries, walkAreaFeature } from './mapHelpers'

const origin = { lat: 25.3109, lng: 83.0107 }
const walkArea = { min: { x: -150, y: -150 }, max: { x: 150, y: 150 } }

describe('walkAreaFeature', () => {
  it('is a closed ring of the four walk-area corners as [lng, lat]', () => {
    const f = walkAreaFeature(origin, walkArea)
    const ring = f.geometry.coordinates[0]
    expect(ring).toHaveLength(5)
    expect(ring[0]).toEqual(ring[4])
    const corners = ring.slice(0, 4).map(([lng, lat]) => toLocal({ lat, lng }, origin))
    const xs = corners.map((c) => Math.round(c.x)).sort((a, b) => a - b)
    const ys = corners.map((c) => Math.round(c.y)).sort((a, b) => a - b)
    expect(xs).toEqual([-150, -150, 150, 150])
    expect(ys).toEqual([-150, -150, 150, 150])
  })
})

describe('searchTries (B39)', () => {
  it('tries what was typed, then once without its last word; one word has no second try', () => {
    expect(searchTries(' Rajputana hostel, gate ')).toEqual(['Rajputana hostel, gate', 'Rajputana hostel'])
    expect(searchTries('Pushkar')).toEqual(['Pushkar'])
  })
})

describe('nominatimUrl', () => {
  it('asks for JSON, at most 5 results, with the query encoded', () => {
    const url = new URL(nominatimUrl('Kashi Vishwanath Temple & ghat'))
    expect(url.origin + url.pathname).toBe('https://nominatim.openstreetmap.org/search')
    expect(url.searchParams.get('format')).toBe('json')
    expect(url.searchParams.get('limit')).toBe('5')
    expect(url.searchParams.get('q')).toBe('Kashi Vishwanath Temple & ghat')
  })
})

describe('parseNominatim', () => {
  it('turns string lat/lon into numbers and lon into lng', () => {
    const places = parseNominatim([
      { display_name: 'Kashi Vishwanath Temple, Varanasi', lat: '25.3109', lon: '83.0107' },
    ])
    expect(places).toEqual([{ name: 'Kashi Vishwanath Temple, Varanasi', lat: 25.3109, lng: 83.0107 }])
  })

  it('keeps only the first of rows with the same name', () => {
    const row = { display_name: 'Temple, Varanasi', lat: '25.3', lon: '83.0' }
    expect(parseNominatim([row, { ...row, lat: '25.31' }])).toHaveLength(1)
  })

  it('drops rows without usable coordinates and copes with junk', () => {
    expect(parseNominatim([{ display_name: 'x', lat: 'abc', lon: '1' }, null, 5])).toEqual([])
    expect(parseNominatim({ error: 'busy' })).toEqual([])
  })
})

describe('createThrottle', () => {
  it('waits so calls are at least the gap apart', () => {
    let now = 0
    const wait = createThrottle(1000, () => now)
    expect(wait()).toBe(0)
    now = 300
    expect(wait()).toBe(700)
    now = 1000
    now = 2500
    expect(wait()).toBe(0)
  })
})
