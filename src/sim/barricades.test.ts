import { describe, expect, it } from 'vitest'
import type { Fix, Frame, Layout, LayoutElement, Metrics, RoadNetwork, SimResult, Vec2 } from '../shared/types'
import { findHotspots, planBarricades, planPosts } from './barricades'

const noRoads: RoadNetwork = { nodes: [], segments: [] }
const wall = (id: string, ...points: Vec2[]): LayoutElement => ({ id, kind: 'wall', points })

function venue(elements: LayoutElement[], roads = noRoads): Layout {
  return { version: 1, name: 'test', origin: { lat: 0, lng: 0 }, walkArea: { min: { x: -30, y: -30 }, max: { x: 30, y: 60 } }, elements, roads }
}

/** `n` frames 2 s apart, each with a crowd of 8 people standing at `at` and the given road loads. */
function crowdFrames(n: number, at: Vec2 | null, roadLoad: Record<string, number> = {}): Frame[] {
  return Array.from({ length: n }, (_, i) => ({
    tSec: i * 2,
    people: new Float32Array(at ? Array.from({ length: 8 }, () => [at.x, at.y]).flat() : []),
    cars: new Float32Array(0),
    peopleDensity: new Float32Array(at ? new Array(8).fill(4) : []),
    roadLoad,
  }))
}

const result = (frames: Frame[]): SimResult => ({ metrics: {} as Metrics, frames })

/** A corridor 4 m wide from (0, -20) north to the target at y = 50, with a gate across it at y = 20. */
function corridor(role?: LayoutElement['role']): Layout {
  return venue([
    wall('w1', { x: -2, y: -30 }, { x: -2, y: 60 }),
    wall('w2', { x: 2, y: -30 }, { x: 2, y: 60 }),
    { id: 'g', kind: 'gate', points: [{ x: -2, y: 20 }, { x: 2, y: 20 }], ...(role && { role }) },
    { id: 'spawn', kind: 'spawn', points: [{ x: 0, y: -20 }] },
    { id: 'target', kind: 'target', label: 'Hall', points: [{ x: -1.5, y: 52 }, { x: 1.5, y: 52 }, { x: 1.5, y: 56 }, { x: -1.5, y: 56 }] },
  ])
}

describe('findHotspots', () => {
  it('needs 2 minutes at amber or worse', () => {
    expect(findHotspots(result(crowdFrames(50, { x: 0, y: 10 })))).toEqual([]) // 100 s
    const found = findHotspots(result(crowdFrames(70, { x: 0, y: 10 }))) // 140 s
    expect(found).toHaveLength(1)
    expect(Math.abs(found[0].p.x)).toBeLessThan(2)
    expect(Math.abs(found[0].p.y - 10)).toBeLessThan(2)
  })
})

describe('planBarricades and planPosts', () => {
  it('splits a busy two-way gate and posts two people at it', () => {
    const layout = corridor('both')
    const run = result(crowdFrames(70, { x: 0, y: 22 }))
    const barricades = planBarricades(layout, run)
    const split = barricades.filter((b) => b.kind === 'split')
    expect(split).toHaveLength(1)
    expect(split[0].id).toBe('B1')
    expect(split[0].reason).toBe('Keeps people coming in apart from people leaving')
    // Runs at right angles to the gate (north-south), 10 m each side of its middle.
    expect(split[0].points[0].x).toBeCloseTo(0)
    expect(split[0].points[1].x).toBeCloseTo(0)
    expect(Math.abs(split[0].points[1].y - split[0].points[0].y)).toBeCloseTo(20)

    const posts = planPosts(layout, run, [], barricades)
    const atGate = posts.filter((p) => Math.hypot(p.p.x, p.p.y - 20) <= 1)
    expect(atGate).toHaveLength(1)
    expect(atGate[0].people).toBeGreaterThanOrEqual(2)
    expect(atGate[0].duty).toContain('Keep the gate clear')
  })

  it('does not split a gate that is not busy, or that is entry only', () => {
    expect(planBarricades(corridor('both'), result(crowdFrames(70, null))).filter((b) => b.kind === 'split')).toEqual([])
    expect(planBarricades(corridor('entry'), result(crowdFrames(70, { x: 0, y: 22 }))).filter((b) => b.kind === 'split')).toEqual([])
  })

  it('queues people up in front of the target', () => {
    const layout = corridor()
    const barricades = planBarricades(layout, result(crowdFrames(70, { x: 0, y: 46 })))
    const queue = barricades.filter((b) => b.kind === 'queue')
    expect(queue).toHaveLength(2)
    const gap = Math.hypot(queue[0].points[0].x - queue[1].points[0].x, queue[0].points[0].y - queue[1].points[0].y)
    expect(gap).toBeCloseTo(1.2, 1)
  })

  it('puts a crossing barricade and a two-person post where a route crosses a busy road', () => {
    const roads: RoadNetwork = {
      nodes: [
        { id: 'a', p: { x: -30, y: 10 }, edge: true },
        { id: 'b', p: { x: 30, y: 10 }, edge: true },
      ],
      segments: [{ id: 'r', from: 'a', to: 'b', points: [{ x: -30, y: 10 }, { x: 30, y: 10 }], lanes: 2, oneway: false, kind: 'secondary' }],
    }
    const layout = { ...corridor(), roads }
    const busy = result(crowdFrames(3, null, { r: 0.5 }))
    const barricades = planBarricades(layout, busy)
    const crossing = barricades.filter((b) => b.kind === 'crossing')
    expect(crossing).toHaveLength(4)
    // Pieces run along the road (west to east) on both kerbs, leaving a 4 m gap at x = 0.
    for (const b of crossing) expect(Math.abs(b.points[0].y - b.points[1].y)).toBeCloseTo(0)

    const posts = planPosts(layout, busy, [], barricades)
    const stop = posts.find((p) => p.duty.includes('Stop cars while people cross'))
    expect(stop?.people).toBe(2)
    expect(Math.hypot(stop!.p.x, stop!.p.y - 10)).toBeLessThan(1)
    // The gap is 4 m wide around the crossing point; each piece is 10 m long.
    for (const b of crossing) {
      const [near, far] = b.points.map((p) => Math.abs(p.x - stop!.p.x)).sort((x, y) => x - y)
      expect(near).toBeCloseTo(2, 0)
      expect(far).toBeCloseTo(12, 0)
    }

    // A quiet road gets nothing.
    expect(planBarricades(layout, result(crowdFrames(3, null, { r: 0.2 }))).filter((b) => b.kind === 'crossing')).toEqual([])
  })

  it('draws the fix barrier as a block barricade', () => {
    const fix: Fix = {
      kind: 'add-barrier',
      targetId: 'g',
      params: { ax: 0, ay: 0, bx: 10, by: 0 },
      description: 'Put a barrier along Main Road in front of the gate, to keep the queue off the road',
    }
    const [b] = planBarricades(corridor(), result([]), fix)
    expect(b.kind).toBe('block')
    expect(b.reason).toBe(fix.description)
    expect(b.points).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }])
  })

  it('posts one person at each lot entrance and names the next lot', () => {
    const roads: RoadNetwork = {
      nodes: [
        { id: 'a', p: { x: -60, y: 0 }, edge: true },
        { id: 'b', p: { x: 60, y: 0 } },
      ],
      segments: [{ id: 'r', from: 'a', to: 'b', points: [{ x: -60, y: 0 }, { x: 60, y: 0 }], lanes: 2, oneway: false, kind: 'residential' }],
    }
    const lot = (id: string, label: string, x: number): LayoutElement => ({
      id,
      kind: 'parking',
      label,
      capacity: 10,
      points: [{ x: x - 5, y: 5 }, { x: x + 5, y: 5 }, { x: x + 5, y: 12 }, { x: x - 5, y: 12 }],
    })
    const layout = { ...corridor(), roads, elements: [...corridor().elements, lot('p1', 'Parking A', -40), lot('p2', 'Parking B', 40)] }
    const run: SimResult = { ...result([]), lots: [{ lotId: 'p1', carsParked: 5 }, { lotId: 'p2', carsParked: 5 }] }
    const posts = planPosts(layout, run, [], [])
    const a = posts.find((p) => p.duty.includes('send cars to Parking B'))
    const b = posts.find((p) => p.duty.includes('send cars to Parking A'))
    expect(a?.people).toBe(1)
    expect(b?.people).toBe(1)
    expect(a!.p.x).toBeLessThan(0)
    expect(posts.map((p) => p.id)).toEqual(posts.map((_, i) => `V${i + 1}`))
  })

  it('adds a post at a hotspot nobody covers, and caps barricades at 10', () => {
    const layout = corridor()
    const posts = planPosts(layout, result(crowdFrames(70, { x: 0, y: 40 })), [], [])
    expect(posts.some((p) => p.duty.includes('Keep people moving') && Math.abs(p.p.y - 40) < 2)).toBe(true)
    expect(planBarricades(layout, result(crowdFrames(70, { x: 0, y: 40 }))).length).toBeLessThanOrEqual(10)
  })
})
