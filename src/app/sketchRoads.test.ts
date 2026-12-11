import { describe, expect, it } from 'vitest'
import { sketchRoads } from './sketch'

describe('sketchRoads (C12)', () => {
  it('keeps roads with two or more good points, and their names', () => {
    const reply = {
      elements: [],
      roads: [
        { points: [{ x: -130, y: -97 }, { x: 130, y: -97 }], name: ' LINK ROAD ' },
        { points: [{ x: -93, y: 75 }, { x: 93, y: 75 }, { x: 93, y: -70 }, { x: -93, y: -70 }, { x: -93, y: 75 }] },
        { points: [{ x: 1, y: 'a' }, { x: 2, y: 2 }] },
        'nonsense',
      ],
    }
    const roads = sketchRoads(reply)
    expect(roads).toHaveLength(2)
    expect(roads[0]).toEqual({ points: [{ x: -130, y: -97 }, { x: 130, y: -97 }], name: 'LINK ROAD' })
    expect(roads[1].points).toHaveLength(5)
    expect(roads[1].name).toBeUndefined()
  })

  it('gives nothing for replies without roads', () => {
    expect(sketchRoads(null)).toEqual([])
    expect(sketchRoads({ elements: [] })).toEqual([])
  })
})
