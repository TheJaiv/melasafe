import { describe, expect, it } from 'vitest'
import { area } from '../tileBuildings'
import { groundUnder, inside, squareAt } from './openGround'

const walkArea = { min: { x: -150, y: -150 }, max: { x: 150, y: 150 } }
const box = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]

describe('groundUnder (A42)', () => {
  it('takes the biggest mapped ground under the tap, as it is', () => {
    const found = groundUnder({ x: 0, y: 0 }, [box(-20, -20, 20, 20), box(-60, -40, 60, 40), box(70, 70, 90, 90)], walkArea)!
    expect(area(found.points)).toBeCloseTo(9600)
    expect(found.bigger).toBe(false)
  })
  it('cuts a ground bigger than the box, and says so', () => {
    const found = groundUnder({ x: 0, y: 0 }, [box(-100, -300, 400, 200)], walkArea)!
    expect(found.bigger).toBe(true)
    expect(area(found.points)).toBeCloseTo(220 * 240)
    expect(inside({ x: 0, y: 0 }, found.points)).toBe(true)
  })
  it('finds nothing off the ground, or on a flower bed', () => {
    expect(groundUnder({ x: 0, y: 0 }, [box(50, 50, 90, 90)], walkArea)).toBeNull()
    expect(groundUnder({ x: 0, y: 0 }, [box(-5, -5, 5, 5)], walkArea)).toBeNull()
  })
})

describe('squareAt (A42)', () => {
  it('has the side asked for and stays inside the box', () => {
    const square = squareAt({ x: 140, y: 0 }, 100, walkArea)
    expect(area(square)).toBeCloseTo(10_000)
    expect(Math.max(...square.map((p) => p.x))).toBe(120)
  })
})
