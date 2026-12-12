import type { Grid } from './grid'

// Walking distance from every cell to the nearest goal. People step to the
// neighbour with the smallest value.

/** Metres to the nearest goal, or Infinity for blocked and unreachable cells. With `weight` (1 or more per cell, A36) a
 * metre through a cell counts as that many, so a way round a queue can be "nearer" than the way through it. */
export function distanceField(grid: Grid, goals: number[], weight?: Float32Array): Float32Array {
  const { w, h, cell, blocked } = grid
  const field = new Float32Array(w * h).fill(Infinity)
  const heap = new CellHeap()
  for (const g of goals) {
    if (blocked[g] || field[g] === 0) continue
    field[g] = 0
    heap.push(g, 0)
  }

  while (heap.size > 0) {
    const distance = heap.topDistance
    const i = heap.pop()
    if (distance > field[i]) continue // a shorter way was found after this was queued
    const col = i % w
    const row = (i - col) / w
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dr === 0 && dc === 0) || !canStep(grid, col, row, dc, dr)) continue
        const n = i + dr * w + dc
        const diagonal = dr !== 0 && dc !== 0
        const size = weight ? cell * weight[n] : cell
        let d = distance + (diagonal ? Math.SQRT2 : 1) * size
        if (!diagonal) d = Math.min(d, straightLine(field, w, h, col + dc, row + dr, size))
        d = Math.fround(d) // so the queued value equals the stored one
        if (d < field[n]) {
          field[n] = d
          heap.push(n, d)
        }
      }
    }
  }
  return field
}

/** Distance at a cell if the goal's wavefront reaches it as a straight line from
 * its side and vertical neighbours (the eikonal equation). Eight-way steps alone
 * overestimate by up to 8%, and people would walk in L-shapes. */
function straightLine(field: Float32Array, w: number, h: number, col: number, row: number, cell: number): number {
  const i = row * w + col
  const a = Math.min(col > 0 ? field[i - 1] : Infinity, col < w - 1 ? field[i + 1] : Infinity)
  const b = Math.min(row > 0 ? field[i - w] : Infinity, row < h - 1 ? field[i + w] : Infinity)
  if (!(Math.abs(a - b) < cell)) return Infinity
  return (a + b + Math.sqrt(2 * cell * cell - (a - b) ** 2)) / 2
}

/** True when a person can step one cell by (dc, dr) without cutting a blocked corner. */
export function canStep(grid: Grid, col: number, row: number, dc: number, dr: number): boolean {
  const { w, h, blocked } = grid
  const c = col + dc
  const r = row + dr
  if (c < 0 || r < 0 || c >= w || r >= h || blocked[r * w + c]) return false
  return dc === 0 || dr === 0 || (!blocked[row * w + c] && !blocked[r * w + col])
}

/** The cells in `from` that cannot reach the field's goals. */
export function unreachable(grid: Grid, field: Float32Array, from: number[]): number[] {
  return from.filter((c) => grid.blocked[c] === 1 || field[c] === Infinity)
}

/** Binary min-heap of cells ordered by distance. */
class CellHeap {
  private cells: number[] = []
  private distances: number[] = []

  get size(): number {
    return this.cells.length
  }

  get topDistance(): number {
    return this.distances[0]
  }

  push(cell: number, distance: number): void {
    let i = this.cells.length
    this.cells.push(cell)
    this.distances.push(distance)
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.distances[parent] <= distance) break
      this.cells[i] = this.cells[parent]
      this.distances[i] = this.distances[parent]
      i = parent
    }
    this.cells[i] = cell
    this.distances[i] = distance
  }

  pop(): number {
    const top = this.cells[0]
    const cell = this.cells.pop()!
    const distance = this.distances.pop()!
    const n = this.cells.length
    if (n === 0) return top
    let i = 0
    for (;;) {
      let child = 2 * i + 1
      if (child >= n) break
      if (child + 1 < n && this.distances[child + 1] < this.distances[child]) child++
      if (this.distances[child] >= distance) break
      this.cells[i] = this.cells[child]
      this.distances[i] = this.distances[child]
      i = child
    }
    this.cells[i] = cell
    this.distances[i] = distance
    return top
  }
}
