import { describe, expect, it } from 'vitest'
import { exampleTemple } from '../shared/examples'
import { distanceField, unreachable } from './field'
import { buildGrid, type Grid } from './grid'

/** Draw a grid as text, top row first: '#' is blocked. */
function gridOf(...rows: string[]): Grid {
  const w = rows[0].length
  const h = rows.length
  const blocked = new Uint8Array(w * h)
  rows.forEach((text, i) => {
    for (let col = 0; col < w; col++) if (text[col] === '#') blocked[(h - 1 - i) * w + col] = 1
  })
  return { w, h, cell: 1, origin: { x: 0, y: 0 }, blocked, gateCells: {}, gateFlow: new Map(), targetCells: [], spawnCells: [], entryCells: [], exitCells: [] }
}

describe('distanceField', () => {
  it('is 10 at the far end of a straight 10 m corridor', () => {
    const field = distanceField(gridOf('...........'), [0])
    expect(field[0]).toBe(0)
    expect(field[10]).toBeCloseTo(10, 4)
  })

  it('charges 1.414 for a diagonal step', () => {
    const field = distanceField(gridOf('...', '...', '...'), [0])
    expect(field[8]).toBeCloseTo(2 * Math.SQRT2, 2)
  })

  it('is close to the straight-line distance in open ground', () => {
    const grid = gridOf(...Array.from({ length: 41 }, () => '.'.repeat(101)))
    const field = distanceField(grid, [0])
    for (const [col, row] of [[100, 10], [100, 40], [50, 20], [30, 30]]) {
      const straight = Math.hypot(col, row)
      expect(Math.abs(field[row * 101 + col] - straight) / straight).toBeLessThan(0.03)
    }
  })

  it('measures metres, not cells', () => {
    const grid = { ...gridOf('......'), cell: 2 }
    expect(distanceField(grid, [0])[5]).toBeCloseTo(10, 4)
  })

  it('takes the nearest of several goals', () => {
    const field = distanceField(gridOf('...........'), [0, 10])
    expect(field[8]).toBeCloseTo(2, 4)
  })

  it('is Infinity inside a walled-off cell, and unreachable lists it', () => {
    const grid = gridOf('.....', '.###.', '.#.#.', '.###.', '.....')
    const field = distanceField(grid, [0])
    const inside = 2 * 5 + 2
    expect(field[inside]).toBe(Infinity)
    expect(unreachable(grid, field, [inside, 4, 0])).toEqual([inside])
  })

  it('does not squeeze between two blocked corners', () => {
    const grid = gridOf('#.', '.#')
    expect(distanceField(grid, [0])[3]).toBe(Infinity)
  })

  it('walks around a wall corner instead of cutting it', () => {
    const grid = gridOf('..', '.#')
    // From the bottom-left to the top-right: up then right.
    expect(distanceField(grid, [0])[3]).toBeCloseTo(2, 4)
  })

  it('copes with no goals and with goals inside a wall', () => {
    const grid = gridOf('.#.')
    expect([...distanceField(grid, [])]).toEqual([Infinity, Infinity, Infinity])
    expect(distanceField(grid, [1])[0]).toBe(Infinity)
  })

  it('gets from the temple spawn to darshan through the gate', () => {
    const grid = buildGrid(exampleTemple, 1)
    const field = distanceField(grid, grid.targetCells)
    expect(unreachable(grid, field, grid.spawnCells)).toEqual([])
    // Straight line is about 155 m; the only way in is the south gate.
    const d = field[grid.spawnCells[0]]
    expect(d).toBeGreaterThan(150)
    expect(d).toBeLessThan(260)

    const closed = { ...grid, blocked: grid.blocked.slice() }
    for (const c of grid.gateCells['gate-main']) closed.blocked[c] = 1
    expect(unreachable(closed, distanceField(closed, grid.targetCells), grid.spawnCells)).toEqual(grid.spawnCells)
  })
})
