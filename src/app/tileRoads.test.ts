import { describe, expect, it } from 'vitest'
import { toLatLng } from '../shared/geo'
import type { Layout, RoadNetwork, Vec2 } from '../shared/types'
import fixture from './fixtures/tile-edge-road.json'
import { roadsFromLines, tilesAround, withRoads, type TileLine } from './tileRoads'

const O = { lat: 26.4873527, lng: 74.5488305 }
const line = (pts: Vec2[], cls = 'minor', oneway = 0): TileLine => ({
  cls,
  oneway,
  coords: pts.map((p) => {
    const ll = toLatLng(p, O)
    return [ll.lng, ll.lat] as [number, number]
  }),
})
const len = (pts: Vec2[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0)
const total = (r: RoadNetwork) => r.segments.reduce((s, g) => s + len(g.points), 0)

function dist(p: Vec2, a: Vec2, b: Vec2) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

/** Metres of road lying on top of another road (drawn twice). */
function overlapM(r: RoadNetwork): number {
  let m = 0
  r.segments.forEach((s, si) => {
    for (let i = 1; i < s.points.length; i++) {
      const a = s.points[i - 1]
      const b = s.points[i]
      const steps = Math.floor(len([a, b]))
      for (let k = 1; k < steps; k++) {
        const p = { x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps }
        // Roads meeting at a junction are close to each other just there; that is not drawing twice.
        const ends = [s.points[0], s.points[s.points.length - 1]]
        if (ends.some((e) => Math.hypot(e.x - p.x, e.y - p.y) < 3)) continue
        const onOther = r.segments.some((o, oi) => oi !== si && o.points.some((q, j) => j > 0 && dist(p, o.points[j - 1], q) < 1))
        if (onOther) m++
      }
    }
  })
  return m
}

describe('roads from the map tiles', () => {
  it('joins a road the tiles cut at their edge into one segment, drawn once', () => {
    const lines = fixture.lines as unknown as TileLine[]
    const r = roadsFromLines(lines, [], fixture.origin, 1200)
    const edge = fixture.tileEdgeX
    const crossing = r.segments.filter(
      (s) =>
        Math.abs(s.points[0].y - fixture.crossingY) < 60 &&
        s.points.some((p, i) => i > 0 && (p.x - edge) * (s.points[i - 1].x - edge) < 0),
    )
    expect(crossing.length).toBeGreaterThan(0)
    for (const s of crossing) {
      // One piece across the edge: neither end of it was left at the cut.
      expect(Math.abs(s.points[0].x - edge)).toBeGreaterThan(3)
      expect(Math.abs(s.points[s.points.length - 1].x - edge)).toBeGreaterThan(3)
    }
    // Both tiles draw these roads past their edge (their buffers); each road comes back once.
    expect(overlapM(r)).toBeLessThan(5)
  })

  it('keeps one copy of a road two tiles both drew, overlapping', () => {
    const a = line([{ x: 0, y: 0 }, { x: 60, y: 0 }])
    const b = line([{ x: 40, y: 0.3 }, { x: 100, y: 0.3 }])
    const r = roadsFromLines([a, b], [], O, 1200)
    expect(r.segments).toHaveLength(1)
    expect(total(r)).toBeGreaterThan(99)
    expect(total(r)).toBeLessThan(101)
  })

  it('drops an exact copy', () => {
    const a = line([{ x: 0, y: 0 }, { x: 50, y: 10 }, { x: 100, y: 0 }])
    const r = roadsFromLines([a, a], [], O, 1200)
    expect(r.segments).toHaveLength(1)
  })

  it('splits roads where they meet, and keeps oneway and kind', () => {
    const main = line([{ x: -100, y: 0 }, { x: 0, y: 0 }, { x: 100, y: 0 }], 'primary')
    const side = line([{ x: 0, y: 0 }, { x: 0, y: 80 }], 'service', 1)
    const r = roadsFromLines([main, side], [], O, 1200)
    expect(r.segments).toHaveLength(3)
    expect(r.segments.filter((s) => s.kind === 'primary')).toHaveLength(2)
    const s = r.segments.find((x) => x.kind === 'service')!
    expect(s.oneway).toBe(true)
    expect(s.points[0]).toEqual({ x: 0, y: 0 })
  })

  it('leaves out paths, rail and roads being built', () => {
    const r = roadsFromLines(
      [line([{ x: 0, y: 0 }, { x: 50, y: 0 }], 'path'), line([{ x: 0, y: 5 }, { x: 50, y: 5 }], 'rail'), line([{ x: 0, y: 9 }, { x: 50, y: 9 }], 'primary_construction')],
      [],
      O,
      1200,
    )
    expect(r.segments).toHaveLength(0)
  })

  it('cuts at the radius and marks the cut ends as where cars come in', () => {
    const r = roadsFromLines([line([{ x: 0, y: 0 }, { x: 2000, y: 0 }], 'secondary')], [], O, 1200)
    const far = r.nodes.find((n) => n.p.x > 1100)!
    expect(far.edge).toBe(true)
    expect(far.p.x).toBeCloseTo(1200, 0)
  })

  it('gives a road the name drawn along it', () => {
    const name = { name: 'Brahma Temple Road', coords: line([{ x: 0, y: 1 }, { x: 100, y: 1 }]).coords }
    const r = roadsFromLines([line([{ x: 0, y: 0 }, { x: 100, y: 0 }])], [name], O, 1200)
    expect(r.segments[0].name).toBe('Brahma Temple Road')
  })

  it('knows which tiles cover a place', () => {
    expect(tilesAround(O, 1200)).toEqual([
      { x: 11584, y: 6940, z: 14 },
      { x: 11584, y: 6941, z: 14 },
      { x: 11585, y: 6940, z: 14 },
      { x: 11585, y: 6941, z: 14 },
    ])
  })

  it('snaps drop-offs onto the new roads', () => {
    const roads = roadsFromLines([line([{ x: -50, y: 0 }, { x: 50, y: 0 }])], [], O, 1200)
    const layout: Layout = {
      version: 1,
      name: 'test',
      origin: O,
      walkArea: { min: { x: -50, y: -50 }, max: { x: 50, y: 50 } },
      elements: [{ id: 'd1', kind: 'dropoff', points: [{ x: 10, y: 7 }], roadId: 'old' }],
      roads: { nodes: [], segments: [] },
    }
    const moved = withRoads(layout, roads).elements[0]
    expect(moved.points[0]).toEqual({ x: 10, y: 0 })
    expect(moved.roadId).toBe(roads.segments[0].id)
  })
})
