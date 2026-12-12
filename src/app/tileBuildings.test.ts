import { describe, expect, it } from 'vitest'
import type { Layout, Vec2 } from '../shared/types'
import { distanceField } from '../sim/field'
import { buildGrid, cellAt } from '../sim/grid'
import { buildingsFromRings, isMapBuilding, withBuildings, withoutBuildings } from './tileBuildings'

const rect = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]

/** An open 120 x 60 m ground: people arrive on the left and walk to a target on the right. */
function ground(target: Vec2[] = rect(100, 25, 110, 35)): Layout {
  return {
    version: 1,
    name: 'test ground',
    origin: { lat: 25.26, lng: 82.99 },
    walkArea: { min: { x: 0, y: 0 }, max: { x: 120, y: 60 } },
    roads: { nodes: [], segments: [] },
    elements: [
      { id: 'in', kind: 'spawn', points: [{ x: 5, y: 30 }] },
      { id: 'goal', kind: 'target', points: target },
    ],
  }
}

/** Walking distance from the arrival point to the target, on the simulator's own grid. */
function walk(layout: Layout): number {
  const grid = buildGrid(layout, 1)
  const field = distanceField(grid, grid.targetCells)
  return field[cellAt(grid, { x: 5, y: 30 })]
}

describe('buildings from the map (B30)', () => {
  it('makes the walk go round a building that stands between the arrival point and the target', () => {
    const open = ground()
    const straight = walk(open)
    const blocked = withBuildings(open, [rect(50, 10, 60, 50)])
    expect(blocked.elements.filter(isMapBuilding)).toHaveLength(1)
    const round = walk(blocked)
    expect(Number.isFinite(round)).toBe(true)
    expect(round).toBeGreaterThan(straight + 5)
  })

  it('keeps a target drawn on a building reachable: that building is left open', () => {
    const hostel = rect(90, 20, 115, 40)
    const layout = ground(rect(95, 25, 105, 35)) // the target is drawn inside the hostel
    const out = withBuildings(layout, [hostel, rect(50, 45, 60, 58)])
    expect(out.elements.filter(isMapBuilding).map((e) => e.points)).toEqual([rect(50, 45, 60, 58)])
    expect(Number.isFinite(walk(out))).toBe(true)
  })

  it('leaves a building open when an arrival point or gate is within 2 m of it', () => {
    const layout = ground()
    expect(withBuildings(layout, [rect(6, 25, 15, 35)]).elements.some(isMapBuilding)).toBe(false) // spawn 1 m away
    expect(withBuildings(layout, [rect(10, 25, 15, 35)]).elements.some(isMapBuilding)).toBe(true) // 5 m away
  })

  it('skips buildings outside the walk area, and the user layout comes back unchanged', () => {
    const layout = ground()
    expect(withBuildings(layout, [rect(300, 300, 320, 320)])).toBe(layout)
    const merged = withBuildings(layout, [rect(50, 10, 60, 50)])
    expect(withoutBuildings(merged)).toEqual(layout)
  })

  it('reads tile rings into local metres, dropping slivers and repeats from neighbouring tiles', () => {
    const origin = { lat: 25.26, lng: 82.99 }
    const ring: [number, number][] = [
      [82.99, 25.26],
      [82.9901, 25.26],
      [82.9901, 25.2601],
      [82.99, 25.2601],
      [82.99, 25.26],
    ]
    const sliver: [number, number][] = [
      [82.991, 25.261],
      [82.99101, 25.261],
      [82.99101, 25.26101],
      [82.991, 25.261],
    ]
    const got = buildingsFromRings([ring, ring, sliver], origin)
    expect(got).toHaveLength(1)
    expect(got[0]).toHaveLength(4)
    expect(Math.abs(got[0][1].x - got[0][0].x)).toBeGreaterThan(9) // about 10 m wide
  })
})
