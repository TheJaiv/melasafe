import { describe, expect, it } from 'vitest'
import { pushkarTemple } from '../shared/examples'
import cached from '../../public/venues/pushkar.roads.json'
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

describe('the cached Pushkar roads (B08a)', () => {
  const net = parseRoads(cached)!

  it('is a road network with ways in and out at its edge', () => {
    expect(net).not.toBeNull()
    expect(net.segments.length).toBeGreaterThan(300)
    expect(net.nodes.some((n) => n.edge)).toBe(true)
    // About 1.5 km around the temple, and small enough to load fast.
    const far = Math.max(...net.nodes.map((n) => Math.hypot(n.p.x, n.p.y)))
    expect(far).toBeGreaterThan(1400)
    expect(far).toBeLessThan(1510)
    expect(JSON.stringify(cached).length).toBeLessThan(1_500_000)
  })

  it('every segment joins nodes that exist', () => {
    const ids = new Set(net.nodes.map((n) => n.id))
    for (const s of net.segments) {
      expect(ids.has(s.from)).toBe(true)
      expect(ids.has(s.to)).toBe(true)
    }
  })

  it('carries the drop-off onto a real road, within a few metres', () => {
    const before = pushkarTemple.elements.find((e) => e.kind === 'dropoff')!
    const after = exampleWithRoads(net).elements.find((e) => e.kind === 'dropoff')!
    expect(net.segments.some((s) => s.id === after.roadId)).toBe(true)
    expect(Math.hypot(after.points[0].x - before.points[0].x, after.points[0].y - before.points[0].y)).toBeLessThan(5)
  })
})
