import { describe, expect, it } from 'vitest'
import type { Layout, LayoutElement } from '../shared/types'
import { addRoad } from './editor/editorModel'
import { imageToLocal, insideCorners, overlayCorners, placeReadPlan, readRoads } from './overlay'

const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 6)

describe('imageToLocal', () => {
  const centre = { x: 100, y: 50 }

  it('keeps a point where it is when there is no rotation, shifted by the centre', () => {
    const p = imageToLocal({ x: 10, y: 5 }, centre, 0)
    near(p.x, 110)
    near(p.y, 55)
  })

  it('a point 10 m right of the centre lands 10 m south of it at 90 degrees clockwise', () => {
    const p = imageToLocal({ x: 10, y: 0 }, centre, 90)
    near(p.x, centre.x)
    near(p.y, centre.y - 10)
  })

  it('a point 10 m up the image lands 10 m east of the centre at 90 degrees clockwise', () => {
    const p = imageToLocal({ x: 0, y: 10 }, centre, 90)
    near(p.x, centre.x + 10)
    near(p.y, centre.y)
  })

  it('turns half way round at 180 and back at -90 versus 270', () => {
    const half = imageToLocal({ x: 10, y: 0 }, centre, 180)
    near(half.x, centre.x - 10)
    near(half.y, centre.y)
    const a = imageToLocal({ x: 3, y: 4 }, centre, -90)
    const b = imageToLocal({ x: 3, y: 4 }, centre, 270)
    near(a.x, b.x)
    near(a.y, b.y)
  })

  it('keeps distances from the centre', () => {
    const p = imageToLocal({ x: 30, y: 40 }, centre, 37)
    near(Math.hypot(p.x - centre.x, p.y - centre.y), 50)
  })
})

describe('overlayCorners', () => {
  const centre = { x: 0, y: 0 }

  it('with no rotation spans widthM from west to east, top corners above the bottom ones', () => {
    // aspect = pixel width / pixel height, so 2 means twice as wide as tall
    const [tl, tr, br, bl] = overlayCorners(centre, 100, 2, 0)
    near(tl.x, -50)
    near(tr.x, 50)
    near(tr.x - tl.x, 100)
    near(br.x, 50)
    near(bl.x, -50)
    near(tl.y, 25)
    near(tr.y, 25)
    near(br.y, -25)
    near(bl.y, -25)
  })

  it('follows the centre', () => {
    const [tl, , br] = overlayCorners({ x: 200, y: -80 }, 60, 1, 0)
    near(tl.x, 170)
    near(tl.y, -50)
    near(br.x, 230)
    near(br.y, -110)
  })

  it('at 90 degrees clockwise the top-left corner moves to the top-right of the map', () => {
    const [tl, tr] = overlayCorners(centre, 100, 2, 90)
    // image top-left (-50, 25) turned clockwise by 90 is (25, 50)
    near(tl.x, 25)
    near(tl.y, 50)
    // image top-right (50, 25) turned clockwise by 90 is (25, -50)
    near(tr.x, 25)
    near(tr.y, -50)
  })

  it('keeps the four sides the same length at any rotation', () => {
    const c = overlayCorners({ x: 5, y: 5 }, 80, 1.5, 33)
    const side = (a: number, b: number) => Math.hypot(c[a].x - c[b].x, c[a].y - c[b].y)
    near(side(0, 1), 80)
    near(side(2, 3), 80)
    near(side(1, 2), 80 / 1.5)
    near(side(3, 0), 80 / 1.5)
  })
})

describe('insideCorners', () => {
  it('is true inside the turned image and false outside it', () => {
    const corners = overlayCorners({ x: 0, y: 0 }, 100, 2, 90) // 50 m wide on the map after turning, 100 m tall
    expect(insideCorners({ x: 0, y: 0 }, corners)).toBe(true)
    expect(insideCorners({ x: 20, y: 45 }, corners)).toBe(true)
    expect(insideCorners({ x: 40, y: 0 }, corners)).toBe(false)
    expect(insideCorners({ x: 0, y: 60 }, corners)).toBe(false)
  })
})

const empty: Layout = {
  version: 1,
  name: 'Test',
  origin: { lat: 26.4874, lng: 74.5488 },
  walkArea: { min: { x: -150, y: -150 }, max: { x: 150, y: 150 } },
  elements: [],
  roads: { nodes: [], segments: [] },
}

describe('placeReadPlan', () => {
  const reply = {
    elements: [
      { id: 'gate-1', kind: 'gate', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], role: 'entry', width: 10 },
      { id: 'stall-1', kind: 'stall', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }] },
    ],
    roads: [{ points: [[-20, 0], [20, 0]], name: 'Main road' }],
  }

  it('moves every returned point with the centre and rotation', () => {
    const next = placeReadPlan(empty, reply, { x: 100, y: 100 }, 90)
    const gate = next.layout.elements.find((e) => e.kind === 'gate')!
    // (10, 0) turned 90 degrees clockwise is (0, -10), then + (100, 100)
    near(gate.points[1].x, 100)
    near(gate.points[1].y, 90)
    near(gate.points[0].x, 100)
    near(gate.points[0].y, 100)
    expect(gate.role).toBe('entry')
    expect(gate.width).toBe(10)
  })

  it('gives new elements ids that do not clash with the ones already drawn', () => {
    const drawn: LayoutElement = { id: 'gate-1', kind: 'gate', points: [{ x: 1, y: 1 }, { x: 2, y: 2 }], role: 'both', width: 1 }
    const next = placeReadPlan({ ...empty, elements: [drawn] }, reply, { x: 0, y: 0 }, 0)
    const ids = next.layout.elements.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('gate-1')
    expect(ids).toContain('gate-2')
    expect(next.layout.elements[0]).toBe(drawn)
    expect(next.added).toBe(2)
  })

  it('adds returned roads through addRoad, placed like the elements', () => {
    const next = placeReadPlan(empty, reply, { x: 0, y: 0 }, 0)
    expect(next.roads).toBe(1)
    const road = next.layout.roads.segments.find((s) => s.id.startsWith('drawn-road-'))!
    expect(road.name).toBe('Main road')
    near(road.points[0].x, -20)
    near(road.points[road.points.length - 1].x, 20)
    const direct = addRoad(empty, [{ x: -20, y: 0 }, { x: 20, y: 0 }], { name: 'Main road' })
    expect(next.layout.roads.segments.length).toBe(direct.roads.segments.length)
  })

  it('works when the reply has no roads (today the API sends none)', () => {
    const next = placeReadPlan(empty, { elements: reply.elements }, { x: 0, y: 0 }, 0)
    expect(next.roads).toBe(0)
    expect(next.layout.roads.segments).toHaveLength(0)
    expect(next.added).toBe(2)
  })

  it('returns the same layout when nothing usable came back', () => {
    const next = placeReadPlan(empty, { elements: [], roads: [] }, { x: 0, y: 0 }, 0)
    expect(next.layout).toBe(empty)
    expect(next.added).toBe(0)
    expect(next.roads).toBe(0)
  })
})

describe('readRoads', () => {
  it('takes [x, y] pairs (the C12 shape) and {x, y} points', () => {
    const roads = readRoads({
      roads: [
        { points: [[0, 0], [10, 0]], name: 'A' },
        { points: [{ x: 0, y: 5 }, { x: 10, y: 5 }] },
      ],
    })
    expect(roads).toHaveLength(2)
    expect(roads[0].points).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }])
    expect(roads[0].name).toBe('A')
    expect(roads[1].points[1]).toEqual({ x: 10, y: 5 })
    expect(roads[1].name).toBeUndefined()
  })

  it('drops roads with fewer than 2 real points and survives rubbish', () => {
    expect(readRoads({ roads: [{ points: [[0, 0]] }, { points: [[0, 0], ['a', 1]] }, null, 7] })).toEqual([])
    expect(readRoads(null)).toEqual([])
    expect(readRoads({ roads: 'no' })).toEqual([])
  })
})
