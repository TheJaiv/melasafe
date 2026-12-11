import { describe, expect, it } from 'vitest'
import { exampleTemple } from '../shared/examples'
import type { Layout, LayoutElement, Vec2 } from '../shared/types'
import { buildGrid, cellAt, cellCentre, type Grid } from './grid'

/** A 20 x 20 m venue with (0, 0) at its bottom-left corner. */
function venue(elements: LayoutElement[]): Layout {
  return {
    version: 1,
    name: 'test',
    origin: { lat: 0, lng: 0 },
    walkArea: { min: { x: 0, y: 0 }, max: { x: 20, y: 20 } },
    elements,
    roads: { nodes: [], segments: [] },
  }
}

const wall = (...points: Vec2[]): LayoutElement => ({ id: 'w', kind: 'wall', points })
const blockedAt = (g: Grid, x: number, y: number) => g.blocked[cellAt(g, { x, y })] === 1

/** Every cell reachable from `start`, allowing diagonal steps (the leakiest walker). */
function flood(g: Grid, start: number): Set<number> {
  const seen = new Set([start])
  const queue = [start]
  while (queue.length > 0) {
    const i = queue.pop()!
    const col = i % g.w
    const row = (i - col) / g.w
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = col + dc
        const r = row + dr
        if (c < 0 || r < 0 || c >= g.w || r >= g.h) continue
        const n = r * g.w + c
        if (g.blocked[n] || seen.has(n)) continue
        seen.add(n)
        queue.push(n)
      }
    }
  }
  return seen
}

describe('buildGrid', () => {
  it('blocks wall cells and opens gate cells on the same wall', () => {
    const g = buildGrid(
      venue([
        wall({ x: 0, y: 10 }, { x: 20, y: 10 }),
        { id: 'g', kind: 'gate', role: 'both', points: [{ x: 8, y: 10 }, { x: 12, y: 10 }] },
      ]),
      1,
    )
    expect(blockedAt(g, 5.5, 10.5)).toBe(true)
    expect(blockedAt(g, 15.5, 10.5)).toBe(true)
    expect(g.gateCells.g).toHaveLength(4)
    for (const i of g.gateCells.g) expect(g.blocked[i]).toBe(0)
    // Exactly the 4 m opening, not a cell more on either side.
    expect(blockedAt(g, 7.5, 10.5)).toBe(true)
    expect(blockedAt(g, 12.5, 10.5)).toBe(true)
  })

  it('turns exampleTemple into a 300 x 300 grid people can walk through', () => {
    const g = buildGrid(exampleTemple, 1)
    expect([g.w, g.h, g.cell]).toEqual([300, 300, 1])
    expect(g.origin).toEqual({ x: -150, y: -150 })
    expect(g.gateCells['gate-main'].length).toBeGreaterThan(0)
    expect(g.targetCells.length).toBeGreaterThan(0)
    expect(g.spawnCells.length).toBeGreaterThan(0)
    expect(g.exitCells).toEqual(g.gateCells['gate-main'])
    expect(flood(g, g.spawnCells[0]).has(g.targetCells[0])).toBe(true)
  })

  it('seals the temple when its gate is removed', () => {
    const closed = { ...exampleTemple, elements: exampleTemple.elements.filter((e) => e.kind !== 'gate') }
    closed.elements = [...closed.elements, wall({ x: -2, y: -20 }, { x: 2, y: -20 })]
    const g = buildGrid(closed, 1)
    expect(flood(g, g.spawnCells[0]).has(g.targetCells[0])).toBe(false)
  })

  it('does not let people slip diagonally through a sloped wall', () => {
    for (const end of [20, 13, 7.3]) {
      const g = buildGrid(venue([wall({ x: -1, y: -1 }, { x: 21, y: end })]), 1)
      const reached = flood(g, cellAt(g, { x: 0.5, y: 19.5 }))
      expect(reached.has(cellAt(g, { x: 19.5, y: 0.5 }))).toBe(false)
    }
  })

  it('uses gate.width over the drawn length, so widening a gate opens more wall', () => {
    const at = (width?: number) =>
      buildGrid(
        venue([
          wall({ x: 0, y: 10 }, { x: 20, y: 10 }),
          { id: 'g', kind: 'gate', role: 'both', width, points: [{ x: 8, y: 10 }, { x: 12, y: 10 }] },
        ]),
        1,
      )
    expect(at(8).gateCells.g).toHaveLength(8)
    expect(blockedAt(at(8), 6.5, 10.5)).toBe(false)
    expect(at(2).gateCells.g).toHaveLength(2)
    expect(blockedAt(at(2), 8.5, 10.5)).toBe(true)
  })

  it('still opens a gate drawn up to a metre off its wall', () => {
    const g = buildGrid(
      venue([
        wall({ x: 0, y: 10.2 }, { x: 20, y: 10.2 }),
        { id: 'g', kind: 'gate', role: 'both', points: [{ x: 8, y: 9.4 }, { x: 12, y: 9.4 }] },
      ]),
      1,
    )
    expect(flood(g, cellAt(g, { x: 1.5, y: 1.5 })).has(cellAt(g, { x: 1.5, y: 18.5 }))).toBe(true)
  })

  it('opens a gate in a sloped wall', () => {
    const g = buildGrid(
      venue([
        wall({ x: -1, y: -1 }, { x: 21, y: 21 }),
        { id: 'g', kind: 'gate', role: 'both', points: [{ x: 8, y: 8 }, { x: 12, y: 12 }] },
      ]),
      1,
    )
    expect(flood(g, cellAt(g, { x: 0.5, y: 19.5 })).has(cellAt(g, { x: 19.5, y: 0.5 }))).toBe(true)
  })

  it('blocks the inside of a stall', () => {
    const g = buildGrid(
      venue([{ id: 's', kind: 'stall', points: [{ x: 4, y: 4 }, { x: 8, y: 4 }, { x: 8, y: 7 }, { x: 4, y: 7 }] }]),
      1,
    )
    expect(g.blocked.reduce((n, b) => n + b, 0)).toBe(12)
    expect(blockedAt(g, 4.5, 4.5)).toBe(true)
    expect(blockedAt(g, 8.5, 4.5)).toBe(false)
  })

  it('sorts gates into ways in and ways out', () => {
    const gate = (id: string, role: 'entry' | 'exit' | 'both', y: number): LayoutElement => ({
      id, kind: 'gate', role, points: [{ x: 8, y }, { x: 12, y }],
    })
    const g = buildGrid(venue([gate('in', 'entry', 5), gate('out', 'exit', 10), gate('any', 'both', 15)]), 1)
    expect(g.entryCells).toEqual([...g.gateCells.in, ...g.gateCells.any])
    expect(g.exitCells).toEqual([...g.gateCells.out, ...g.gateCells.any])
  })

  it('ignores shapes outside the walk area instead of wrapping to another row', () => {
    const g = buildGrid(
      venue([
        wall({ x: 25, y: 5 }, { x: 40, y: 5 }),
        { id: 's', kind: 'stall', points: [{ x: 30, y: 2 }, { x: 35, y: 2 }, { x: 35, y: 8 }, { x: 30, y: 8 }] },
      ]),
      1,
    )
    expect(g.blocked.reduce((n, b) => n + b, 0)).toBe(0)
  })

  it('moves a spawn outside the walk area to the nearest edge cell', () => {
    const g = buildGrid(venue([{ id: 'p', kind: 'spawn', points: [{ x: 60, y: 5.5 }] }]), 1)
    expect(g.spawnCells).toEqual([cellAt(g, { x: 19.5, y: 5.5 })])
  })

  it('works with coarser cells', () => {
    const g = buildGrid(exampleTemple, 2)
    expect([g.w, g.h]).toEqual([150, 150])
    expect(g.gateCells['gate-main']).toHaveLength(2)
    expect(flood(g, g.spawnCells[0]).has(g.targetCells[0])).toBe(true)
  })

  it('converts between cells and metres', () => {
    const g = buildGrid(exampleTemple, 1)
    expect(cellCentre(g, cellAt(g, { x: -149.2, y: -147.9 }))).toEqual({ x: -149.5, y: -147.5 })
    expect(cellAt(g, { x: 150, y: 0 })).toBe(-1)
  })
})
