import { describe, expect, it } from 'vitest'
import { exampleTemple } from '../shared/examples'
import type { Layout, LayoutElement, Metrics, RoadNetwork, SimResult, Vec2 } from '../shared/types'
import { planSigns, walkRoute } from './signs'

const noRoads: RoadNetwork = { nodes: [], segments: [] }
const result = (lots?: SimResult['lots']): SimResult => ({ metrics: {} as Metrics, frames: [], ...(lots && { lots }) })
const wall = (id: string, ...points: Vec2[]): LayoutElement => ({ id, kind: 'wall', points })

function venue(elements: LayoutElement[], roads = noRoads): Layout {
  return {
    version: 1,
    name: 'test',
    origin: { lat: 0, lng: 0 },
    walkArea: { min: { x: -60, y: -10 }, max: { x: 10, y: 60 } },
    elements,
    roads,
  }
}

/** A 4 m wide corridor from (0, 0) north to y = 40, then west to x = -55. */
const corridor = (): Layout =>
  venue([
    wall('w1', { x: -2, y: -10 }, { x: -2, y: 38 }),
    wall('w2', { x: 2, y: -10 }, { x: 2, y: 42 }),
    wall('w3', { x: -60, y: 38 }, { x: -2, y: 38 }),
    wall('w4', { x: -60, y: 42 }, { x: 2, y: 42 }),
    { id: 'spawn', kind: 'spawn', points: [{ x: 0, y: 0 }] },
    { id: 'target', kind: 'target', points: [{ x: -58, y: 39 }, { x: -52, y: 39 }, { x: -52, y: 41 }, { x: -58, y: 41 }] },
  ])

describe('planSigns', () => {
  it('puts one walk banner at the corner of a corridor, pointing left', () => {
    const walk = planSigns(corridor(), result()).filter((s) => s.audience === 'walk')
    expect(walk).toHaveLength(1)
    expect(walk[0].arrow).toBe('left')
    expect(walk[0].kind).toBe('event')
    expect(walk[0].label).toBe('Event')
    expect(walk[0].headingDeg).toBeGreaterThan(250)
    expect(walk[0].headingDeg).toBeLessThan(290)
    expect(Math.hypot(walk[0].p.x - 0, walk[0].p.y - 40)).toBeLessThan(8)
  })

  it('walkRoute goes from the spawn to the target, and from outside the area', () => {
    const route = walkRoute(corridor(), { x: 0, y: 0 })
    expect(route[0]).toEqual({ x: 0.5, y: 0.5 })
    expect(route.at(-1)!.x).toBeLessThan(-51)
    expect(walkRoute(corridor(), { x: 0, y: -500 }).length).toBeGreaterThan(40)
    expect(walkRoute(venue([]), { x: 0, y: 0 })).toEqual([])
  })

  it('points a drive banner right where a road from the south meets a T and the lot is east', () => {
    const roads: RoadNetwork = {
      nodes: [
        { id: 's', p: { x: 0, y: -100 }, edge: true },
        { id: 'j', p: { x: 0, y: 0 } },
        { id: 'e', p: { x: 100, y: 0 } },
        { id: 'w', p: { x: -100, y: 0 } },
      ],
      segments: [
        { id: 'r1', from: 's', to: 'j', points: [{ x: 0, y: -100 }, { x: 0, y: 0 }], lanes: 1, oneway: false, kind: 'residential' },
        { id: 'r2', from: 'j', to: 'e', points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], lanes: 1, oneway: false, kind: 'residential' },
        { id: 'r3', from: 'j', to: 'w', points: [{ x: 0, y: 0 }, { x: -100, y: 0 }], lanes: 1, oneway: false, kind: 'residential' },
      ],
    }
    const lot: LayoutElement = { id: 'p', kind: 'parking', capacity: 20, points: [{ x: 56, y: 4 }, { x: 64, y: 4 }, { x: 64, y: 12 }, { x: 56, y: 12 }] }
    const signs = planSigns(venue([lot], roads), result([{ lotId: 'p', carsParked: 12 }]))
    expect(signs).toEqual([{ id: 'S1', p: { x: 0, y: 0 }, headingDeg: 90, arrow: 'right', audience: 'drive', kind: 'parking', label: 'Parking A' }])
  })

  it('skips a lot that got no cars', () => {
    const roads: RoadNetwork = {
      nodes: [
        { id: 's', p: { x: 0, y: -100 }, edge: true },
        { id: 'j', p: { x: 0, y: 0 } },
        { id: 'e', p: { x: 100, y: 0 } },
        { id: 'w', p: { x: -100, y: 0 } },
      ],
      segments: [
        { id: 'r1', from: 's', to: 'j', points: [{ x: 0, y: -100 }, { x: 0, y: 0 }], lanes: 1, oneway: false, kind: 'residential' },
        { id: 'r2', from: 'j', to: 'e', points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], lanes: 1, oneway: false, kind: 'residential' },
        { id: 'r3', from: 'j', to: 'w', points: [{ x: 0, y: 0 }, { x: -100, y: 0 }], lanes: 1, oneway: false, kind: 'residential' },
      ],
    }
    const lot: LayoutElement = { id: 'p', kind: 'parking', capacity: 20, label: 'Back lot', points: [{ x: 56, y: 4 }, { x: 64, y: 4 }, { x: 64, y: 12 }] }
    expect(planSigns(venue([lot], roads), result([{ lotId: 'p', carsParked: 0 }]))).toEqual([])
    expect(planSigns(venue([lot], roads), result())[0].label).toBe('Back lot')
  })

  it('gives the example temple at most 14 banners, every walk banner inside the walk area', () => {
    const lots = exampleTemple.elements.filter((e) => e.kind === 'parking').map((e) => ({ lotId: e.id, carsParked: 5 }))
    const signs = planSigns(exampleTemple, result(lots))
    expect(signs.length).toBeLessThanOrEqual(14)
    expect(signs.filter((s) => s.audience === 'drive').length).toBeLessThanOrEqual(6)
    expect(signs.filter((s) => s.audience === 'walk').length).toBeLessThanOrEqual(8)
    const { min, max } = exampleTemple.walkArea
    for (const s of signs.filter((x) => x.audience === 'walk')) {
      expect(s.p.x).toBeGreaterThanOrEqual(min.x)
      expect(s.p.x).toBeLessThanOrEqual(max.x)
      expect(s.p.y).toBeGreaterThanOrEqual(min.y)
      expect(s.p.y).toBeLessThanOrEqual(max.y)
    }
    expect(signs.map((s) => s.id)).toEqual(signs.map((_, i) => `S${i + 1}`))
    // Drive banners come first.
    expect(signs.findIndex((s) => s.audience === 'walk')).toBeGreaterThanOrEqual(signs.filter((s) => s.audience === 'drive').length)
  })

  it('gives the same banners twice', () => {
    expect(planSigns(exampleTemple, result())).toEqual(planSigns(exampleTemple, result()))
  })
})
