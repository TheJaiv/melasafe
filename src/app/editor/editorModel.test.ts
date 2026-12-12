import { describe, expect, it } from 'vitest'
import { exampleTemple } from '../../shared/examples'
import type { Layout } from '../../shared/types'
import {
  finishShape,
  hitTest,
  GATE_STYLE,
  layoutToFeatures,
  loadLayout,
  moveElement,
  nearestRoadPoint,
  parseLayoutJson,
  saveLayout,
  serializeLayout,
} from './editorModel'

const pts = (...xy: number[]) => xy.reduce<{ x: number; y: number }[]>((a, v, i) => (i % 2 ? a : [...a, { x: v, y: xy[i + 1] }]), [])

describe('finishShape', () => {
  it('needs enough points for each kind', () => {
    expect(finishShape('wall', pts(0, 0), [], exampleTemple.roads)).toBeNull()
    expect(finishShape('stall', pts(0, 0, 1, 0), [], exampleTemple.roads)).toBeNull()
    expect(finishShape('spawn', [], [], exampleTemple.roads)).toBeNull()
    expect(finishShape('wall', pts(0, 0, 5, 0), [], exampleTemple.roads)?.points).toHaveLength(2)
  })

  it('gives a gate two points, role both and its length as width', () => {
    const g = finishShape('gate', pts(0, 0, 3, 4, 9, 9), [], exampleTemple.roads)!
    expect(g.points).toEqual(pts(0, 0, 3, 4))
    expect(g.role).toBe('both')
    expect(g.width).toBe(5)
  })

  it('gives parking a capacity and keeps ids unique', () => {
    const existing = [{ id: 'parking-1', kind: 'parking' as const, points: [] }]
    const p = finishShape('parking', pts(0, 0, 10, 0, 10, 10), existing, exampleTemple.roads)!
    expect(p.capacity).toBeGreaterThan(0)
    expect(p.id).not.toBe('parking-1')
  })

  it('snaps a drop-off onto the nearest road and stores its id', () => {
    const d = finishShape('dropoff', pts(10, -35), [], exampleTemple.roads)!
    expect(d.roadId).toBe('road-main-2')
    expect(d.points[0].x).toBeCloseTo(10)
    expect(d.points[0].y).toBeCloseTo(-40)
  })

  it('keeps a drop-off without roadId when there are no roads', () => {
    const d = finishShape('dropoff', pts(1, 1), [], { nodes: [], segments: [] })!
    expect(d.roadId).toBeUndefined()
    expect(d.points).toEqual(pts(1, 1))
  })
})

describe('nearestRoadPoint', () => {
  it('projects onto the closest segment piece', () => {
    const r = nearestRoadPoint({ x: 100, y: -70 }, exampleTemple.roads)!
    expect(r.roadId).toBe('road-park')
    expect(r.p.x).toBeCloseTo(100)
    expect(r.p.y).toBeCloseTo(-80)
  })
})

describe('hitTest', () => {
  const els = exampleTemple.elements
  it('finds points, lines and polygons near the tap', () => {
    expect(hitTest({ x: -140.5, y: -42 }, els, 3)).toBe('spawn-lane')
    expect(hitTest({ x: 0, y: -20.5 }, els, 2)).toBe('gate-main')
    expect(hitTest({ x: 0, y: 25 }, els, 2)).toBe('target-darshan')
    expect(hitTest({ x: 300, y: 300 }, els, 2)).toBeNull()
  })
})

describe('moveElement', () => {
  it('shifts every point and leaves the original alone', () => {
    const g = exampleTemple.elements[1]
    const m = moveElement(g, 1, -2)
    expect(m.points).toEqual(pts(-1, -22, 3, -22))
    expect(g.points).toEqual(pts(-2, -20, 2, -20))
  })
})

describe('save, load, export and import', () => {
  function memoryStorage() {
    const data = new Map<string, string>()
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
  }

  it('round-trips through storage', () => {
    const s = memoryStorage()
    expect(loadLayout(s)).toBeNull()
    saveLayout(s, exampleTemple)
    expect(loadLayout(s)).toEqual(exampleTemple)
  })

  it('exported JSON loads back unchanged', () => {
    const text = serializeLayout(exampleTemple)
    const back = parseLayoutJson(text)
    expect(back).toEqual({ ok: true, layout: exampleTemple })
    expect(serializeLayout((back as { layout: Layout }).layout)).toBe(text)
  })

  it('rejects files that are not a layout', () => {
    expect(parseLayoutJson('not json').ok).toBe(false)
    expect(parseLayoutJson('{"version":2}').ok).toBe(false)
    expect(parseLayoutJson(JSON.stringify({ ...exampleTemple, elements: 'x' })).ok).toBe(false)
  })

  it('ignores broken storage instead of crashing', () => {
    const s = memoryStorage()
    s.setItem('melasafe.layout.v1', '{oops')
    expect(loadLayout(s)).toBeNull()
  })
})

describe('gate roles on the map', () => {
  it('gives each gate use its own colour and the feature carries the role (default both)', () => {
    expect(new Set(Object.values(GATE_STYLE).map((g) => g.color)).size).toBe(3)
    const layout = { ...exampleTemple, elements: [{ id: 'g1', kind: 'gate' as const, points: [{ x: 0, y: 0 }, { x: 3, y: 0 }], role: 'exit' as const }, { id: 'g2', kind: 'gate' as const, points: [{ x: 5, y: 0 }, { x: 8, y: 0 }] }] }
    const roles = layoutToFeatures(layout, null).features.map((f) => f.properties.role)
    expect(roles).toEqual(['exit', 'both'])
  })
})

describe('layoutToFeatures', () => {
  it('makes one feature per element with kind, id and selected', () => {
    const fc = layoutToFeatures(exampleTemple, 'gate-main')
    expect(fc.features).toHaveLength(exampleTemple.elements.length)
    const gate = fc.features.find((f) => f.properties.id === 'gate-main')!
    expect(gate.geometry.type).toBe('LineString')
    expect(gate.properties.selected).toBe(true)
    expect(fc.features.find((f) => f.properties.id === 'stall-prasad')!.geometry.type).toBe('Polygon')
    expect(fc.features.find((f) => f.properties.id === 'spawn-lane')!.geometry.type).toBe('Point')
  })
})

describe('gate tags', () => {
  const gates = (n: number): Layout => ({
    ...exampleTemple,
    elements: Array.from({ length: n }, (_, i) => ({
      id: `G${i + 1}`,
      kind: 'gate' as const,
      points: [{ x: i * 10, y: 0 }, { x: i * 10 + 3, y: 0 }],
      label: `Gate ${i + 1} (Queen's Road)`,
    })),
  })
  it('names each gate on the map when there are 10 or more', () => {
    const tags = layoutToFeatures(gates(10), null).features.map((f) => f.properties.tag)
    expect(tags[0]).toBe('Gate 1')
    expect(tags[9]).toBe('Gate 10')
  })
  it('leaves a few gates unnamed, so small plans stay clean', () => {
    expect(layoutToFeatures(gates(3), null).features.every((f) => f.properties.tag === '')).toBe(true)
  })
})
