import { describe, expect, it } from 'vitest'
import { fitWithin, sketchElements } from './sketch'

describe('fitWithin', () => {
  it('shrinks the longer side to the limit and keeps the shape', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
  })
  it('leaves small photos alone', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  })
})

describe('sketchElements', () => {
  const reply = {
    elements: [
      { id: 'gate-1', kind: 'gate', points: [{ x: -2, y: -20 }, { x: 2, y: -20 }], role: 'entry', width: 4 },
      { id: 'wall-1', kind: 'wall', points: [{ x: -40, y: -20 }, { x: -40, y: 40 }] },
      { id: 'x', kind: 'helipad', points: [{ x: 0, y: 0 }] },
      { id: 'bad', kind: 'wall', points: [{ x: 'a', y: 0 }] },
      { id: 'short', kind: 'stall', points: [{ x: 0, y: 0 }, { x: 1, y: 0 }] },
    ],
    widthM: 120,
    heightM: 90,
    model: 'adaption:gemma-4-31b-it',
  }

  it('keeps only elements the editor understands, with enough real points', () => {
    const els = sketchElements(reply)
    expect(els.map((e) => e.kind)).toEqual(['gate', 'wall'])
    expect(els[0].role).toBe('entry')
    expect(els[0].width).toBe(4)
  })

  it('gives the elements fresh unique ids', () => {
    const els = sketchElements({ elements: [reply.elements[1], reply.elements[1]] })
    expect(new Set(els.map((e) => e.id)).size).toBe(2)
  })

  it('returns nothing for a broken reply', () => {
    expect(sketchElements(null)).toEqual([])
    expect(sketchElements({ elements: 'nope' })).toEqual([])
  })
})
