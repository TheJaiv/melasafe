import { describe, expect, it } from 'vitest'
import { exampleTemple, pushkarTemple } from '../shared/examples'
import { shantiVihar } from '../shared/society'
import type { Layout, LayoutElement, Vec2 } from '../shared/types'
import { checkDrawing } from './drawingCheck'

const at = (x: number, y: number): Vec2 => ({ x, y })
const shape = (id: string, kind: LayoutElement['kind'], points: Vec2[]): LayoutElement => ({ id, kind, points })

/** A walled yard with a gate in the north wall; `gap` leaves a hole beside the gate. */
function yard(gap: number, extra: LayoutElement[] = []): Layout {
  return {
    version: 1,
    name: 'yard',
    origin: { lat: 0, lng: 0 },
    walkArea: { min: at(-50, -50), max: at(50, 50) },
    roads: { nodes: [], segments: [] },
    elements: [
      shape('w', 'wall', [at(2 + gap, 20), at(20, 20), at(20, -20), at(-20, -20), at(-20, 20), at(-2, 20)]),
      shape('g', 'gate', [at(-2, 20), at(2, 20)]),
      shape('t', 'target', [at(-10, -10), at(10, -10), at(10, 0), at(-10, 0)]),
      shape('s', 'spawn', [at(0, 40)]),
      ...extra,
    ],
  }
}

describe('checkDrawing', () => {
  it('says nothing about a closed yard or the demo venues', () => {
    expect(checkDrawing(yard(0))).toEqual([])
    for (const layout of [exampleTemple, pushkarTemple, shantiVihar]) expect(checkDrawing(layout)).toEqual([])
  })

  it('finds a hole beside a gate and says how wide and where', () => {
    const warnings = checkDrawing(yard(3))
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toMatch(/3\.0 m opening in the wall on the north side/)
  })

  it('finds where people go sticking out past a wall', () => {
    const layout = yard(0)
    layout.elements.find((e) => e.id === 't')!.points[0] = at(-30, -10)
    expect(checkDrawing(layout).join()).toMatch(/crosses a wall/)
  })

  it('finds sources outside the simulated box', () => {
    expect(checkDrawing(yard(0, [shape('s2', 'spawn', [at(0, 80)])]))[0]).toMatch(/^1 "Where people come from" point is outside/)
  })
})
