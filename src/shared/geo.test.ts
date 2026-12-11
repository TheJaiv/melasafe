import { describe, expect, it } from 'vitest'
import { toLatLng, toLocal } from './geo'

const origin = { lat: 25.3176, lng: 82.9739 }

describe('geo projection', () => {
  it('maps the origin to (0, 0)', () => {
    expect(toLocal(origin, origin)).toEqual({ x: 0, y: 0 })
  })

  it('round-trips a point 1 km away to within 1 cm', () => {
    const back = toLocal(toLatLng({ x: 1000, y: -700 }, origin), origin)
    expect(back.x).toBeCloseTo(1000, 2)
    expect(back.y).toBeCloseTo(-700, 2)
  })
})
