import { describe, expect, it } from 'vitest'
import { pushkarTemple } from '../shared/examples'
import { exampleWithRoads, parseRoads } from './exampleVenue'

const roads = {
  nodes: [
    { id: 'a', p: { x: 0, y: 0 } },
    { id: 'b', p: { x: 10, y: 0 }, edge: true },
  ],
  segments: [{ id: 's1', from: 'a', to: 'b', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], lanes: 1, oneway: false, kind: 'other' }],
}

describe('parseRoads', () => {
  it('accepts a road network', () => {
    expect(parseRoads(roads)).toEqual(roads)
  })
  it('rejects anything else (for example the HTML page a server sends for a missing file)', () => {
    expect(parseRoads(null)).toBeNull()
    expect(parseRoads({ nodes: [] })).toBeNull()
    expect(parseRoads({ nodes: [], segments: [{ id: 1 }] })).toBeNull()
    expect(parseRoads({ nodes: [], segments: [] })).toBeNull()
  })
})

describe('exampleWithRoads', () => {
  it('uses cached roads when given, else the built-in ones', () => {
    expect(exampleWithRoads(null)).toEqual(pushkarTemple)
    const withCache = exampleWithRoads(parseRoads(roads))
    expect(withCache.roads).toEqual(roads)
    expect(withCache.elements.filter((e) => e.kind !== 'dropoff')).toEqual(pushkarTemple.elements.filter((e) => e.kind !== 'dropoff'))
  })

  it('moves drop-offs onto the cached roads', () => {
    const d = exampleWithRoads(parseRoads(roads)).elements.find((e) => e.kind === 'dropoff')!
    expect(d.roadId).toBe('s1')
    expect(d.points[0].y).toBeCloseTo(0)
  })
})
