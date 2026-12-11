import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../../shared/examples'
import { DEFAULT_SIM_OPTIONS, type Layout } from '../../shared/types'
import { simulate } from '../../sim'
import { addRoad, removeRoad } from './editorModel'

const segs = (l: Layout) => l.roads.segments.map((s) => s.id)

describe('addRoad', () => {
  it('reuses a node within 10 m', () => {
    // n-a is at (-60, -40); start 6 m away from it.
    const l = addRoad(exampleTemple, [
      { x: -60, y: -46 },
      { x: -60, y: -90 },
    ])
    const road = l.roads.segments.at(-1)!
    expect(road.from).toBe('n-a')
    expect(road.points[0]).toEqual({ x: -60, y: -40 })
    expect(road.kind).toBe('service')
    expect(road.lanes).toBe(1)
    expect(road.oneway).toBe(false)
    expect(l.roads.nodes.filter((n) => n.id === road.to)).toHaveLength(1) // a new node at the far end
  })

  it('splits a road when an end lands within 8 m of its middle', () => {
    // road-main-2 runs from (-60,-40) to (60,-40); end at (0,-45), 5 m off its middle.
    const l = addRoad(
      exampleTemple,
      [
        { x: 0, y: -100 },
        { x: 0, y: -45 },
      ],
      { name: 'Society lane', oneway: true },
    )
    expect(segs(l)).not.toContain('road-main-2')
    const halves = l.roads.segments.filter((s) => s.id.startsWith('road-main-2'))
    expect(halves).toHaveLength(2)
    for (const h of halves) {
      expect(h.kind).toBe('secondary')
      expect(h.lanes).toBe(2)
      expect(h.name).toBe('Temple Road')
    }
    const split = l.roads.nodes.find((n) => n.p.x === 0 && n.p.y === -40)!
    expect(halves.map((h) => [h.from, h.to])).toEqual([
      ['n-a', split.id],
      [split.id, 'n-b'],
    ])
    const road = l.roads.segments.at(-1)!
    expect(road.to).toBe(split.id)
    expect(road.oneway).toBe(true)
    expect(road.name).toBe('Society lane')
  })

  it('keeps drop-offs on the half of a split road they stand on', () => {
    // dropoff-gate sits on road-main-2 at (0,-40); split it at x = 30.
    const l = addRoad(exampleTemple, [
      { x: 30, y: -100 },
      { x: 30, y: -44 },
    ])
    const dropoff = l.elements.find((e) => e.id === 'dropoff-gate')!
    expect(segs(l)).toContain(dropoff.roadId)
    expect(dropoff.roadId).toMatch(/^road-main-2/)
    const half = l.roads.segments.find((s) => s.id === dropoff.roadId)!
    expect(half.points[0].x).toBeLessThanOrEqual(0)
  })

  it('ignores roads with fewer than 2 points', () => {
    expect(addRoad(exampleTemple, [{ x: 0, y: 0 }])).toBe(exampleTemple)
  })

  it('a road from a parking lot to the middle of a road lets the run park cars there', () => {
    const lot = {
      id: 'parking-far',
      kind: 'parking' as const,
      capacity: 60,
      points: [
        { x: -40, y: -140 },
        { x: 0, y: -140 },
        { x: 0, y: -170 },
        { x: -40, y: -170 },
      ],
    }
    const base: Layout = { ...exampleTemple, elements: [...exampleTemple.elements.filter((e) => e.kind !== 'parking'), lot] }
    const withRoad = addRoad(base, [
      { x: -20, y: -150 },
      { x: -20, y: -44 },
    ])
    const scenario = { ...exampleEveningRush, walkers: 200, cars: 40, twoWheelers: 0, arrivalEndMin: 10, durationMin: 30 }
    const r = simulate(withRoad, scenario, { ...DEFAULT_SIM_OPTIONS, fast: true })
    expect((r.warnings ?? []).filter((w) => /car|vehicle|park/i.test(w))).toEqual([])
    if (r.lots) expect(r.lots.find((x) => x.lotId === 'parking-far')!.carsParked).toBeGreaterThan(0)
  }, 60_000)
})

describe('removeRoad', () => {
  it('removes a drawn road and the end nodes only it used', () => {
    const drawn = addRoad(exampleTemple, [
      { x: -60, y: -46 },
      { x: -60, y: -90 },
    ])
    const road = drawn.roads.segments.at(-1)!
    const back = removeRoad(drawn, road.id)
    expect(segs(back)).toEqual(segs(exampleTemple))
    expect(back.roads.nodes.map((n) => n.id)).toEqual(exampleTemple.roads.nodes.map((n) => n.id))
  })
})
