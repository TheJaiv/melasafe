import type { GateRole, Layout, LayoutElement, RoadKind, RoadNetwork, Vec2 } from '../shared/types'
import { crowdFields, GOAL_EXIT, GOAL_TARGET } from './crowd'
import { unreachable } from './field'
import { buildGrid, cellAt } from './grid'
import { mulberry32 } from './rng'

// Believable made-up venues, for training data. Every venue faces a main road
// to its south, and its ground is north of y = -20.

export interface VenueParams {
  template: 'temple-compound' | 'mela-ground' | 'lane-pandal' | 'ghat'
  gates: number
  gateWidthM: number
  stalls: number
  roadPattern: 'single-road' | 'crossroads' | 'grid'
  parkingLots: number
}

/** Outline of the venue's ground. Gates go on these sides, in this order. */
interface Ground {
  left: number
  right: number
  bottom: number
  top: number
  sides: Side[]
}
type Side = 'south' | 'north' | 'east' | 'west'

const TRIES = 100
const HALF = 150 // the walk area is 300 x 300 m
const ROAD_REACH_M = 1200 // how far the roads go before they leave the map
const ROAD_Y = -45
const GROUND_BOTTOM = -20
const GATE_MARGIN_M = 2 // wall kept at each end of a side
const CLEAR_M = 3 // stalls stay this far from gates, targets and each other
const STALL_TRIES = 30
const ORIGIN = { lat: 25.3176, lng: 82.9739 }

/** A venue where everyone can get in and out. The same inputs give the same venue. */
export function generateVenue(params: VenueParams, seed: number): Layout {
  for (let i = 0; i < TRIES; i++) {
    const layout = drawVenue(params, seed + i)
    if (everyoneCanGetInAndOut(layout)) return { ...layout, name: `${params.template} ${seed}` }
  }
  throw new Error(`No usable ${params.template} venue from seed ${seed}`)
}

function everyoneCanGetInAndOut(layout: Layout): boolean {
  const grid = buildGrid(layout, 1)
  const fields = crowdFields(grid)
  const dropoffs = layout.elements.filter((e) => e.kind === 'dropoff').map((e) => cellAt(grid, e.points[0]))
  return (
    grid.targetCells.length > 0 &&
    unreachable(grid, fields[GOAL_TARGET], [...grid.spawnCells, ...dropoffs]).length === 0 &&
    unreachable(grid, fields[GOAL_EXIT], grid.targetCells).length === 0
  )
}

function drawVenue(params: VenueParams, seed: number): Layout {
  const rng = mulberry32(seed)
  const between = (min: number, max: number) => Math.round(min + rng() * (max - min))
  const ground = groundOf(params.template, between)
  const target = targetOf(params.template, ground, between)
  const gates = gatesOf(params, ground, rng)
  const roads = roadsOf(params.roadPattern)

  const firstGate = middle(gates[0].points)
  const dropoffX = clamp(firstGate.x + between(-15, 15), -70, 70)
  const elements: LayoutElement[] = [
    ...wallsOf(ground),
    ...gates,
    { id: 'target', kind: 'target', points: rectangle(target), label: TARGET_LABELS[params.template] },
    { id: 'dropoff-1', kind: 'dropoff', roadId: 'main-2', points: [{ x: dropoffX, y: ROAD_Y }], label: 'Drop-off' },
    { id: 'spawn-west', kind: 'spawn', points: [{ x: -HALF + between(3, 12), y: ROAD_Y + between(-4, 4) }], label: 'Lane from the bus stand' },
  ]
  if (rng() < 0.5) {
    elements.push({ id: 'spawn-east', kind: 'spawn', points: [{ x: HALF - between(3, 12), y: ROAD_Y + between(-4, 4) }], label: 'Lane from the station' })
  }
  elements.push(...parkingOf(params.parkingLots, between))

  // Stalls last, wherever there is space inside the ground or along the road outside.
  const taken = [target, ...gates.map((g) => grown(boundsOf(g.points), CLEAR_M))]
  for (let i = 0; i < params.stalls; i++) {
    const stall = placeStall(ground, taken, rng)
    if (!stall) continue
    taken.push(stall)
    elements.push({ id: `stall-${i + 1}`, kind: 'stall', points: rectangle(stall) })
  }
  return {
    version: 1,
    name: params.template,
    origin: { ...ORIGIN },
    walkArea: { min: { x: -HALF, y: -HALF }, max: { x: HALF, y: HALF } },
    elements,
    roads,
  }
}

// ---------------------------------------------------------------- the ground

type Between = (min: number, max: number) => number

function groundOf(template: VenueParams['template'], between: Between): Ground {
  const sized = (width: number, depth: number, sides: Side[]): Ground => ({
    left: -Math.round(width / 2),
    right: -Math.round(width / 2) + width,
    bottom: GROUND_BOTTOM,
    top: GROUND_BOTTOM + depth,
    sides,
  })
  switch (template) {
    case 'temple-compound':
      return sized(between(60, 120), between(50, 90), ['south', 'east', 'west', 'north'])
    case 'mela-ground':
      return sized(between(140, 220), between(90, 150), ['south', 'east', 'west', 'north'])
    case 'lane-pandal': // a lane running east to west, open at its two ends
      return sized(between(120, 200), between(8, 16), ['west', 'east'])
    case 'ghat': // the river is along the north side
      return sized(between(100, 200), between(50, 100), ['south', 'west', 'east'])
  }
}

const TARGET_LABELS: Record<VenueParams['template'], string> = {
  'temple-compound': 'Darshan hall',
  'mela-ground': 'Main stage',
  'lane-pandal': 'Pandal',
  ghat: 'Bathing ghat',
}

function targetOf(template: VenueParams['template'], g: Ground, between: Between): Rect {
  switch (template) {
    case 'temple-compound': {
      const w = between(14, 24)
      return { left: -w / 2, right: w / 2, bottom: g.top - between(20, 26), top: g.top - 6 }
    }
    case 'mela-ground': {
      const x = between(-30, 30)
      return { left: x - 20, right: x + 20, bottom: g.top - 35, top: g.top - 10 }
    }
    case 'lane-pandal': {
      const x = between(-10, 10)
      return { left: x - 8, right: x + 8, bottom: g.bottom + 1, top: g.top - 1 }
    }
    case 'ghat':
      return { left: g.left + 10, right: g.right - 10, bottom: g.top - between(8, 14), top: g.top - 1 }
  }
}

/** Walls all the way round. Gates open them up again (see buildGrid). */
function wallsOf(g: Ground): LayoutElement[] {
  const corners = rectangle(g)
  return [{ id: 'wall', kind: 'wall', points: [...corners, corners[0]] }]
}

function gatesOf(params: VenueParams, ground: Ground, rng: () => number): LayoutElement[] {
  const count = Math.max(1, Math.floor(params.gates))
  const onSide = new Map<Side, number>()
  for (let i = 0; i < count; i++) {
    const side = ground.sides[i % ground.sides.length]
    onSide.set(side, (onSide.get(side) ?? 0) + 1)
  }

  const gates: LayoutElement[] = []
  for (const side of ground.sides) {
    const n = onSide.get(side) ?? 0
    for (let k = 0; k < n; k++) {
      const isAcross = side === 'south' || side === 'north'
      const from = (isAcross ? ground.left : ground.bottom) + GATE_MARGIN_M
      const room = ((isAcross ? ground.right : ground.top) - GATE_MARGIN_M - from) / n
      // Each gate has its own equal share of the side.
      const width = Math.round(Math.min(Math.max(1, params.gateWidthM), Math.max(1, room - 1)))
      const a = Math.floor(from + k * room + rng() * (room - width))
      const fixed = { south: ground.bottom, north: ground.top, west: ground.left, east: ground.right }[side]
      const at = (v: number): Vec2 => (isAcross ? { x: v, y: fixed } : { x: fixed, y: v })
      gates.push({ id: `gate-${gates.length + 1}`, kind: 'gate', width, role: 'both', points: [at(a), at(a + width)], label: `Gate ${gates.length + 1}` })
    }
  }
  // With two or more gates, half of the venues keep one for going out only.
  if (gates.length > 1 && rng() < 0.5) {
    gates[0].role = 'entry' satisfies GateRole
    gates[gates.length - 1].role = 'exit' satisfies GateRole
  }
  return gates
}

function placeStall(g: Ground, taken: Rect[], rng: () => number): Rect | undefined {
  for (let i = 0; i < STALL_TRIES; i++) {
    const isOutside = rng() < 0.3
    const w = 3 + Math.floor(rng() * 6)
    const h = 3 + Math.floor(rng() * 3)
    const area = isOutside
      ? { left: g.left, right: g.right, bottom: ROAD_Y + 6, top: g.bottom - 2 }
      : { left: g.left + 2, right: g.right - 2, bottom: g.bottom + 2, top: g.top - 2 }
    const spanX = area.right - area.left - w
    const spanY = area.top - area.bottom - h
    if (spanX < 0 || spanY < 0) continue
    const left = Math.round(area.left + rng() * spanX)
    const bottom = Math.round(area.bottom + rng() * spanY)
    const stall = { left, right: left + w, bottom, top: bottom + h }
    if (!taken.some((other) => overlap(grown(stall, CLEAR_M), other))) return stall
  }
  return undefined
}

// ---------------------------------------------------------------- roads and parking

const CROSS_X = 130 // the road beside the venue
const PARK_X = 250

function roadsOf(pattern: VenueParams['roadPattern']): RoadNetwork {
  const roads: RoadNetwork = { nodes: [], segments: [] }
  const node = (id: string, x: number, y: number) => {
    const isEdge = Math.max(Math.abs(x), Math.abs(y)) >= ROAD_REACH_M
    roads.nodes.push({ id, p: { x, y }, ...(isEdge && { edge: true }) })
  }
  const road = (id: string, kind: RoadKind, lanes: number, name: string, ...stops: string[]) => {
    for (let i = 1; i < stops.length; i++) {
      const ends = [stops[i - 1], stops[i]].map((n) => roads.nodes.find((x) => x.id === n)!)
      roads.segments.push({ id: `${id}-${i}`, from: ends[0].id, to: ends[1].id, points: ends.map((e) => ({ ...e.p })), lanes, oneway: false, kind, name })
    }
  }

  node('west', -ROAD_REACH_M, ROAD_Y)
  node('a', -CROSS_X, ROAD_Y)
  node('b', CROSS_X, ROAD_Y)
  node('p', PARK_X, ROAD_Y)
  node('east', ROAD_REACH_M, ROAD_Y)
  road('main', 'secondary', 2, 'Main Road', 'west', 'a', 'b', 'p', 'east') // main-2 runs past the venue
  if (pattern === 'single-road') return roads

  node('b-north', CROSS_X, ROAD_REACH_M)
  node('b-south', CROSS_X, -ROAD_REACH_M)
  if (pattern === 'crossroads') {
    road('cross', 'tertiary', 2, 'Station Road', 'b-south', 'b', 'b-north')
    return roads
  }

  node('a-north', -CROSS_X, ROAD_REACH_M)
  node('a-south', -CROSS_X, -ROAD_REACH_M)
  for (const [row, y] of [['upper', 250], ['lower', -300]] as const) {
    node(`${row}-west`, -ROAD_REACH_M, y)
    node(`${row}-a`, -CROSS_X, y)
    node(`${row}-b`, CROSS_X, y)
    node(`${row}-east`, ROAD_REACH_M, y)
    road(row, 'residential', 1, row === 'upper' ? 'Back Road' : 'Market Road', `${row}-west`, `${row}-a`, `${row}-b`, `${row}-east`)
  }
  road('cross-a', 'residential', 1, 'College Road', 'a-south', 'lower-a', 'a', 'upper-a', 'a-north')
  road('cross-b', 'tertiary', 2, 'Station Road', 'b-south', 'lower-b', 'b', 'upper-b', 'b-north')
  return roads
}

/** Lots in a row south of the main road, getting further from the venue. */
function parkingOf(count: number, between: Between): LayoutElement[] {
  return Array.from({ length: Math.max(0, Math.floor(count)) }, (_, i) => {
    const left = 165 + i * 75
    const size = { left, right: left + 55, bottom: ROAD_Y - 45, top: ROAD_Y - 8 }
    return { id: `parking-${i + 1}`, kind: 'parking', capacity: between(4, 20) * 10, points: rectangle(size), label: `Parking ${i + 1}` }
  })
}

// ---------------------------------------------------------------- rectangles

interface Rect {
  left: number
  right: number
  bottom: number
  top: number
}

function rectangle({ left, right, bottom, top }: Rect): Vec2[] {
  return [{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }, { x: left, y: top }]
}

function boundsOf(points: Vec2[]): Rect {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) }
}

function grown(r: Rect, by: number): Rect {
  return { left: r.left - by, right: r.right + by, bottom: r.bottom - by, top: r.top + by }
}

function overlap(a: Rect, b: Rect): boolean {
  return a.left < b.right && b.left < a.right && a.bottom < b.top && b.bottom < a.top
}

function middle(points: Vec2[]): Vec2 {
  const b = boundsOf(points)
  return { x: (b.left + b.right) / 2, y: (b.bottom + b.top) / 2 }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}
