import { afterEach, describe, expect, it, vi } from 'vitest'
import fixture from './fixtures/overpass-small.json'
import { fetchRoads, parseOverpass } from './osm'

// The fixture, with 0.001 degrees = 111.32 m:
//
//            5
//            ^ way 101 (one-way north)
//   1---2----3--------4   way 100 (Main Road)
//       |    ^ way 102 (drawn 3 to 6, tagged oneway=-1, so 6 to 3)
//       8    6--------7   way 103 (its last node, 99, is missing)
//    footway
//
// Main Road splits at 3 only: the footway at 2 is not a road for cars.

const origin = { lat: 0, lng: 0 }
const roads = parseOverpass(fixture, origin)
const segment = (id: string) => roads.segments.find((s) => s.id === id)!
const way = (id: number, nodes: number[], tags: Record<string, string>) => ({ type: 'way', id, nodes, tags })
const node = (id: number, lat: number, lon: number) => ({ type: 'node', id, lat, lon })

describe('parseOverpass', () => {
  it('gives the expected segments and nodes for the small fixture', () => {
    expect(roads.segments.map((s) => s.id).sort()).toEqual(['w100-0', 'w100-1', 'w101-0', 'w102-0', 'w103-0'])
    expect(roads.nodes.map((n) => n.id).sort()).toEqual(['n1', 'n3', 'n4', 'n5', 'n6', 'n7'])
  })

  it('splits a way at a shared node and keeps its bends as points', () => {
    expect(segment('w100-0')).toMatchObject({ from: 'n1', to: 'n3', kind: 'secondary', name: 'Main Road' })
    expect(segment('w100-0').points).toEqual([{ x: -334, y: 0 }, { x: -111.3, y: 0 }, { x: 0, y: 0 }])
    expect(segment('w100-1')).toMatchObject({ from: 'n3', to: 'n4' })
  })

  it('reads one-way tags, and turns oneway=-1 around', () => {
    expect(segment('w100-0').oneway).toBe(false)
    expect(segment('w101-0')).toMatchObject({ from: 'n3', to: 'n5', oneway: true })
    expect(segment('w102-0')).toMatchObject({ from: 'n6', to: 'n3', oneway: true })
    expect(segment('w102-0').points[0].y).toBeLessThan(0)
  })

  it('treats a roundabout as one-way', () => {
    const ring = { elements: [way(1, [1, 2, 3, 1], { highway: 'tertiary', junction: 'roundabout' }), node(1, 0, 0), node(2, 0.001, 0), node(3, 0, 0.001)] }
    expect(parseOverpass(ring, origin).segments).toMatchObject([{ from: 'n1', to: 'n1', oneway: true }])
  })

  it('takes lanes from the tag, or 2 on primary and secondary roads and 1 elsewhere', () => {
    expect(segment('w103-0').lanes).toBe(3)
    expect(segment('w100-0').lanes).toBe(2)
    expect(segment('w101-0').lanes).toBe(1)
    const bad = { elements: [way(1, [1, 2], { highway: 'primary', lanes: 'two' }), node(1, 0, 0), node(2, 0, 0.001)] }
    expect(parseOverpass(bad, origin).segments[0].lanes).toBe(2)
  })

  it('cuts roads at the radius and marks the cut as an edge', () => {
    const cut = parseOverpass(fixture, origin, 300)
    const edges = cut.nodes.filter((n) => n.edge).map((n) => n.p)
    // Main Road west, Main Road east, and way 103 east at y = -222.6.
    expect(edges).toHaveLength(3)
    for (const p of edges) expect(Math.hypot(p.x, p.y)).toBeCloseTo(300, 0)
    expect(cut.nodes.find((n) => n.id === 'n3')!.edge).toBeUndefined()
    expect(cut.nodes.find((n) => n.id === 'n1')).toBeUndefined()
  })

  it('marks a node within 30 m of the radius as an edge', () => {
    // n5 and n6 are 222.6 m out.
    const edgeIds = (radiusM: number) => parseOverpass(fixture, origin, radiusM).nodes.filter((n) => n.edge).map((n) => n.id)
    expect(edgeIds(240)).toEqual(expect.arrayContaining(['n5', 'n6']))
    expect(edgeIds(260)).not.toContain('n5')
  })

  it('every segment starts and ends on a node in the list', () => {
    const cut = parseOverpass(fixture, origin, 300)
    const ids = new Set(cut.nodes.map((n) => n.id))
    expect(cut.segments.length).toBeGreaterThan(0)
    for (const s of cut.segments) expect(ids.has(s.from) && ids.has(s.to)).toBe(true)
  })

  it('gives an empty network when there are no roads', () => {
    expect(parseOverpass({ elements: [] }, origin)).toEqual({ nodes: [], segments: [] })
  })

  it('rejects a reply that is not road data, or that Overpass cut short', () => {
    expect(() => parseOverpass({}, origin)).toThrow(/Overpass/)
    expect(() => parseOverpass({ elements: [], remark: 'runtime error: Query timed out' }, origin)).toThrow(/timed out/)
    expect(() => parseOverpass({ error: 'banned' }, origin)).toThrow(/banned/)
  })
})

describe('fetchRoads', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('asks for the area and returns its roads', async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => Response.json(fixture))
    vi.stubGlobal('fetch', fetchMock)
    const found = await fetchRoads({ lat: 0, lng: 0 }, 1000)
    expect(found.segments).toHaveLength(5)
    expect(String(fetchMock.mock.calls[0][1].body)).toContain(encodeURIComponent('around:1000,0,0'))
  })

  it('tries again when Overpass is busy', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn(async () => Response.json(fixture))
    fetchMock.mockImplementationOnce(async () => new Response('busy', { status: 502 }))
    vi.stubGlobal('fetch', fetchMock)
    const found = fetchRoads({ lat: 0, lng: 0 }, 1000)
    await vi.runAllTimersAsync()
    expect((await found).segments).toHaveLength(5)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('gives up with a clear error when Overpass stays down', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn(async () => new Response('busy', { status: 504 }))
    vi.stubGlobal('fetch', fetchMock)
    const failure = expect(fetchRoads({ lat: 0, lng: 0 }, 1000)).rejects.toThrow(/504/)
    await vi.runAllTimersAsync()
    await failure
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('does not repeat a request Overpass refused', async () => {
    const fetchMock = vi.fn(async () => new Response('bad query', { status: 400 }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchRoads({ lat: 0, lng: 0 }, 1000)).rejects.toThrow(/400/)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
