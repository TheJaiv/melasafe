import type { Layout, LayoutElement, Vec2, Walkway } from '../shared/types'
import { sharesDiffer, spawnShares } from './shares'

// The walk area as a grid of square cells. People can stand on any cell that
// is not blocked. Cell index = row * w + col, with row 0 at the south edge.

export interface Grid {
  w: number
  h: number
  /** Cell size in metres. */
  cell: number
  /** Local position of the grid's south-west corner. */
  origin: Vec2
  /** 1 = wall, barrier or stall. */
  blocked: Uint8Array
  gateCells: Record<string, number[]>
  /** People per second each gate cell lets through. */
  gateFlow: Map<number, number>
  targetCells: number[]
  spawnCells: number[]
  /** The part of the people on foot who arrive at each of `spawnCells` (A35). Unset when all get the same. */
  spawnParts?: number[]
  /** Cells of gates people may come in by (role `entry` or `both`). */
  entryCells: number[]
  /** Cells of gates people may leave by (role `exit` or `both`). */
  exitCells: number[]
  /** Targets with `throughputPerMin` (A21): the edge cells people step into from outside, and which target. */
  targetEntry?: Map<number, number>
  /** People per second each such target lets in, by the index in `targetEntry`. */
  targetRates?: number[]
  /** Set only when the layout has walkways (A38): 1 on them, OPEN_GROUND_COST on other ground. */
  walkCost?: Float32Array
  /** The cells of each target with walls round it (B37). */
  walledTargets?: number[][]
  /** Set only when a target has a `capacity` (A37). */
  places?: Places
}

/** Places that hold only so many people (A37), and what lies behind the gates that lead to them. */
export interface Places {
  /** Each place: touching targets with the same label, and the most people it holds. */
  list: { label?: string; capacity: number }[]
  /** 1 + the place each cell is part of; 0 for the rest. */
  placeOf: Uint16Array
  /** Each area behind gates from which only such places can be reached: what they hold together. */
  areas: number[]
  /** 1 + the area each cell is in, the gates into it included; 0 for the rest. */
  areaOf: Uint16Array
}

/** People per second through each metre of a gate, both ways together: 82 a minute,
 * the most the UK Guide to Safety at Sports Grounds (Green Guide) allows on level ground. */
export const GATE_FLOW_PER_M = 82 / 60

/** A metre across open ground puts people off like this many metres of road or path (A38, an assumption). Going round two sides of
 * a lawn is at most 1.4 times the way across, so people go round; they cut across when the way round is over 2.5 times as long. */
export const OPEN_GROUND_COST = 2.5

/** A gate drawn this many metres off its wall still opens the wall. */
const GATE_SNAP_M = 1

export function buildGrid(layout: Layout, cellSize: number): Grid {
  const { min, max } = layout.walkArea
  const grid: Grid = {
    w: Math.ceil((max.x - min.x) / cellSize),
    h: Math.ceil((max.y - min.y) / cellSize),
    cell: cellSize,
    origin: { ...min },
    blocked: new Uint8Array(0),
    gateCells: {},
    gateFlow: new Map(),
    targetCells: [],
    spawnCells: [],
    entryCells: [],
    exitCells: [],
  }
  grid.blocked = new Uint8Array(grid.w * grid.h)
  const ofKind = (...kinds: LayoutElement['kind'][]) => layout.elements.filter((e) => kinds.includes(e.kind))

  for (const e of ofKind('wall', 'barrier')) {
    for (let i = 1; i < e.points.length; i++) {
      for (const c of lineCells(grid, e.points[i - 1], e.points[i])) grid.blocked[c] = 1
    }
  }

  // A gate opens any wall near its line. Stalls come after, so a stall beside
  // the gate keeps its shape, but nothing can block the gate line itself.
  const gates = ofKind('gate').map((e) => ({ e, opening: gateOpening(grid, e) }))
  for (const { opening } of gates) for (const c of opening.near) grid.blocked[c] = 0
  for (const e of ofKind('stall')) for (const c of polygonCells(grid, e.points)) grid.blocked[c] = 1
  for (const { e, opening } of gates) {
    for (const c of opening.line) grid.blocked[c] = 0
    grid.gateCells[e.id] = opening.line
    // A gate with `throughputPerMin` is metered (A23): volunteers let only so many through, however wide it is.
    const metered = e.throughputPerMin !== undefined && e.throughputPerMin > 0 ? e.throughputPerMin / 60 : Infinity
    const flow = Math.min(GATE_FLOW_PER_M * opening.width, metered)
    for (const c of opening.line) grid.gateFlow.set(c, flow / opening.line.length)
    if (e.role !== 'exit') grid.entryCells.push(...opening.line)
    if (e.role !== 'entry') grid.exitCells.push(...opening.line)
  }

  grid.targetEntry = new Map()
  grid.targetRates = []
  for (const e of ofKind('target')) {
    const cells = polygonCells(grid, e.points).filter((c) => !grid.blocked[c])
    // A loop, not push(...cells): a big target (the Chinnaswamy grounds, 64,000 cells) overflows a browser worker's stack as spread arguments.
    for (const c of cells) grid.targetCells.push(c)
    if (e.walled) (grid.walledTargets ??= []).push(cells)
    if (e.throughputPerMin !== undefined && e.throughputPerMin > 0) {
      // A darshan line or ticket check: only so many get in each minute, the rest queue outside.
      const inside = new Set(cells)
      const k = grid.targetRates.length
      grid.targetRates.push(e.throughputPerMin / 60)
      for (const c of cells) {
        const col = c % grid.w
        const edge = [col > 0 ? c - 1 : -1, col < grid.w - 1 ? c + 1 : -1, c - grid.w, c + grid.w].some(
          (n) => n >= 0 && n < grid.blocked.length && !grid.blocked[n] && !inside.has(n),
        )
        if (edge) grid.targetEntry.set(c, k)
      }
    }
  }
  for (const e of ofKind('spawn')) if (e.points.length > 0) grid.spawnCells.push(nearestCell(grid, e.points[0]))
  if (layout.walkways?.length) grid.walkCost = walkCosts(grid, layout.walkways)
  if (sharesDiffer(layout)) grid.spawnParts = [...spawnShares(layout).values()]
  if (ofKind('target').some((e) => (e.capacity ?? 0) > 0)) grid.places = placesOf(grid, ofKind('target'))
  return grid
}

/** What a metre costs in each cell: walkways are 1, all other ground OPEN_GROUND_COST. */
function walkCosts(grid: Grid, walkways: Walkway[]): Float32Array {
  const cost = new Float32Array(grid.w * grid.h).fill(OPEN_GROUND_COST)
  for (const { points, width } of walkways) {
    const half = Math.max(width / 2, grid.cell) // at least two cells wide, so a footpath has no gaps
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]
      const b = points[i]
      const [c0, c1] = range(Math.min(a.x, b.x) - half - grid.origin.x, Math.max(a.x, b.x) + half - grid.origin.x, grid.cell, grid.w)
      const [r0, r1] = range(Math.min(a.y, b.y) - half - grid.origin.y, Math.max(a.y, b.y) + half - grid.origin.y, grid.cell, grid.h)
      const length2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const p = cellCentre(grid, row * grid.w + col)
          const t = length2 ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / length2)) : 0
          if (Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y)) <= half) cost[row * grid.w + col] = 1
        }
      }
    }
  }
  return cost
}

/** Groups the targets into places and finds the areas behind their gates (A37). */
function placesOf(grid: Grid, targets: LayoutElement[]): Places {
  const { w, h, blocked } = grid
  const beside = (c: number) => {
    const col = c % w
    return [col > 0 ? c - 1 : -1, col < w - 1 ? c + 1 : -1, c >= w ? c - w : -1, c + w < w * h ? c + w : -1].filter((n) => n >= 0)
  }
  /** Every cell that can be reached from `start` over cells that pass `open`. */
  const flood = (start: number, open: (c: number) => boolean, visit: (c: number) => void) => {
    const queue = [start]
    visit(start)
    for (let k = 0; k < queue.length; k++) {
      for (const n of beside(queue[k])) {
        if (!open(n)) continue
        visit(n)
        queue.push(n)
      }
    }
  }

  // Which target each cell belongs to: the last drawn, where two overlap.
  const part = new Int32Array(w * h).fill(-1)
  targets.forEach((e, k) => {
    for (const c of polygonCells(grid, e.points)) if (!blocked[c]) part[c] = k
  })
  // Places with a capacity are numbered from 1; the others are only marked, so a gate to one of them never shuts.
  const list: Places['list'] = []
  const placeOf = new Uint16Array(w * h)
  const seen = new Uint8Array(w * h)
  for (let c = 0; c < part.length; c++) {
    if (part[c] < 0 || seen[c]) continue
    const label = targets[part[c]].label
    const cells: number[] = []
    flood(
      c,
      (n) => part[n] >= 0 && !seen[n] && targets[part[n]].label === label,
      (n) => {
        seen[n] = 1
        cells.push(n)
      },
    )
    const capacity = cells.reduce((most, n) => Math.max(most, targets[part[n]].capacity ?? 0), 0)
    if (capacity <= 0) continue
    list.push({ ...(label !== undefined && { label }), capacity })
    for (const n of cells) placeOf[n] = list.length
  }

  // Behind the gates: the ground around each place up to the gate lines. It shuts when all it leads to is full.
  const isGate = new Uint8Array(w * h)
  for (const cells of Object.values(grid.gateCells)) for (const c of cells) isGate[c] = 1
  const areas: number[] = []
  const areaOf = new Uint16Array(w * h)
  const walked = new Uint8Array(w * h)
  for (let c = 0; c < part.length; c++) {
    if (placeOf[c] === 0 || walked[c] || isGate[c]) continue
    const cells: number[] = []
    flood(
      c,
      (n) => !blocked[n] && !isGate[n] && !walked[n],
      (n) => {
        walked[n] = 1
        cells.push(n)
      },
    )
    if (cells.some((n) => part[n] >= 0 && placeOf[n] === 0)) continue // it also leads to a place with no limit
    const inside = new Set(cells.map((n) => placeOf[n]).filter((p) => p > 0))
    areas.push([...inside].reduce((sum, p) => sum + list[p - 1].capacity, 0))
    for (const n of cells) areaOf[n] = areas.length
  }
  // A gate with that area on one side and other ground on the other leads into it. One with the area on both sides does not.
  for (const cells of Object.values(grid.gateCells)) {
    const around = cells.flatMap(beside).filter((n) => !blocked[n] && !isGate[n])
    const area = around.map((n) => areaOf[n]).find((a) => a > 0)
    if (area !== undefined && around.some((n) => areaOf[n] !== area)) for (const c of cells) areaOf[c] = area
  }
  return { list, placeOf, areas, areaOf }
}

/** Index of the cell containing `p`, or -1 outside the grid. */
export function cellAt(grid: Grid, p: Vec2): number {
  return indexOf(grid, Math.floor((p.x - grid.origin.x) / grid.cell), Math.floor((p.y - grid.origin.y) / grid.cell))
}

export function cellCentre(grid: Grid, index: number): Vec2 {
  const col = index % grid.w
  const row = (index - col) / grid.w
  return { x: grid.origin.x + (col + 0.5) * grid.cell, y: grid.origin.y + (row + 0.5) * grid.cell }
}

function indexOf(grid: Grid, col: number, row: number): number {
  return col >= 0 && row >= 0 && col < grid.w && row < grid.h ? row * grid.w + col : -1
}

function nearestCell(grid: Grid, p: Vec2): number {
  const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v / grid.cell)))
  return clamp(p.y - grid.origin.y, grid.h) * grid.w + clamp(p.x - grid.origin.x, grid.w)
}

/** Every cell the segment passes through. Moves one cell sideways or up at a
 * time, never diagonally, so a sloped wall has no corner gaps to slip through. */
export function lineCells(grid: Grid, a: Vec2, b: Vec2): number[] {
  const ax = (a.x - grid.origin.x) / grid.cell
  const ay = (a.y - grid.origin.y) / grid.cell
  const bx = (b.x - grid.origin.x) / grid.cell
  const by = (b.y - grid.origin.y) / grid.cell
  let col = Math.floor(ax)
  let row = Math.floor(ay)
  let colsLeft = Math.abs(Math.floor(bx) - col)
  let rowsLeft = Math.abs(Math.floor(by) - row)
  const stepCol = bx > ax ? 1 : -1
  const stepRow = by > ay ? 1 : -1
  const perCol = 1 / Math.abs(bx - ax)
  const perRow = 1 / Math.abs(by - ay)
  // How far along the segment (0 to 1) the next column or row starts.
  let nextCol = colsLeft > 0 ? (stepCol > 0 ? col + 1 - ax : ax - col) * perCol : Infinity
  let nextRow = rowsLeft > 0 ? (stepRow > 0 ? row + 1 - ay : ay - row) * perRow : Infinity

  const cells: number[] = []
  for (;;) {
    const i = indexOf(grid, col, row)
    if (i >= 0) cells.push(i)
    if (colsLeft === 0 && rowsLeft === 0) return cells
    if (nextCol < nextRow) {
      col += stepCol
      nextCol = --colsLeft > 0 ? nextCol + perCol : Infinity
    } else {
      row += stepRow
      nextRow = --rowsLeft > 0 ? nextRow + perRow : Infinity
    }
  }
}

/** Cells whose centre is inside the polygon (or just its middle cell when the polygon is tiny). */
function polygonCells(grid: Grid, points: Vec2[]): number[] {
  if (points.length === 0) return []
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const colRange = range(Math.min(...xs) - grid.origin.x, Math.max(...xs) - grid.origin.x, grid.cell, grid.w)
  const rowRange = range(Math.min(...ys) - grid.origin.y, Math.max(...ys) - grid.origin.y, grid.cell, grid.h)
  const cells: number[] = []
  for (let row = rowRange[0]; row <= rowRange[1]; row++) {
    for (let col = colRange[0]; col <= colRange[1]; col++) {
      const i = row * grid.w + col
      if (insidePolygon(cellCentre(grid, i), points)) cells.push(i)
    }
  }
  if (cells.length === 0) {
    const mean = (v: number[]) => v.reduce((sum, n) => sum + n, 0) / v.length
    const middle = cellAt(grid, { x: mean(xs), y: mean(ys) })
    if (middle >= 0) cells.push(middle)
  }
  return cells
}

/** First and last cell between two offsets (metres), kept inside the grid. */
function range(from: number, to: number, cell: number, n: number): [number, number] {
  return [Math.max(0, Math.floor(from / cell)), Math.min(n - 1, Math.floor(to / cell))]
}

function insidePolygon(p: Vec2, points: Vec2[]): boolean {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]
    const b = points[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** `line`: the cells people walk through. `near`: the cells within GATE_SNAP_M of it. */
function gateOpening(grid: Grid, gate: LayoutElement): { line: number[]; near: number[]; width: number } {
  if (gate.points.length === 0) return { line: [], near: [], width: 0 }
  const first = gate.points[0]
  const last = gate.points[gate.points.length - 1]
  const drawn = Math.hypot(last.x - first.x, last.y - first.y)
  if (drawn === 0) {
    const line = [cellAt(grid, first)].filter((c) => c >= 0)
    return { line, near: line, width: gate.width ?? grid.cell }
  }
  // Stretch or shrink the drawn line about its middle to the gate's width.
  const width = gate.width ?? drawn
  const ux = (last.x - first.x) / drawn
  const uy = (last.y - first.y) / drawn
  const mid = { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 }
  const a = { x: mid.x - (ux * width) / 2, y: mid.y - (uy * width) / 2 }
  const b = { x: mid.x + (ux * width) / 2, y: mid.y + (uy * width) / 2 }

  // Half-open, so a 4 m gate opens four 1 m cells rather than five.
  const isAcross = (c: number) => {
    const p = cellCentre(grid, c)
    const along = (p.x - a.x) * ux + (p.y - a.y) * uy
    return along >= 0 && along < width
  }
  const crossed = lineCells(grid, a, b)
  let line = crossed.filter(isAcross)
  if (line.length === 0) line = [cellAt(grid, mid)].filter((c) => c >= 0)

  const reach = Math.max(GATE_SNAP_M, grid.cell)
  const colRange = range(Math.min(a.x, b.x) - reach - grid.origin.x, Math.max(a.x, b.x) + reach - grid.origin.x, grid.cell, grid.w)
  const rowRange = range(Math.min(a.y, b.y) - reach - grid.origin.y, Math.max(a.y, b.y) + reach - grid.origin.y, grid.cell, grid.h)
  const near = [...line]
  for (let row = rowRange[0]; row <= rowRange[1]; row++) {
    for (let col = colRange[0]; col <= colRange[1]; col++) {
      const c = row * grid.w + col
      const p = cellCentre(grid, c)
      const off = Math.abs((p.x - a.x) * uy - (p.y - a.y) * ux)
      if (off <= reach + grid.cell / 2 && isAcross(c)) near.push(c)
    }
  }
  return { line, near, width }
}
