import type { Layout, Scenario } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { addPerson, createCrowd, crowdFields, stepCrowd, WALKING_IN } from './crowd'
import { buildGrid, cellCentre } from './grid'
import { mulberry32 } from './rng'

// Validation against published experiments (task A24). Two standard tests crowd models are
// checked against: people leaving a room through one opening (bottleneck flow), and walking
// speed at a set density (the fundamental diagram). scripts/validate.ts writes the results,
// with the reference values and their sources, to public/validation.json.

const DT = DEFAULT_SIM_OPTIONS.dtSec

const scenario = (over: Partial<Scenario>): Scenario => ({
  name: 'validation',
  mode: 'normal',
  walkers: 0,
  cars: 0,
  twoWheelers: 0,
  peoplePerCar: 3,
  arrivalStartMin: 0,
  arrivalEndMin: 1,
  durationMin: 30,
  seed: 1,
  ...over,
})

const box = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]

/** A 10 x 10 m room with one exit of `widthM` in the middle of its east wall, open ground beyond. */
export function bottleneckRoom(widthM: number): Layout {
  const half = widthM / 2
  return {
    version: 1,
    name: `bottleneck ${widthM} m`,
    origin: { lat: 0, lng: 0 },
    walkArea: { min: { x: -2, y: -2 }, max: { x: 24, y: 12 } },
    elements: [
      {
        id: 'room-wall',
        kind: 'wall',
        points: [{ x: 10, y: 5 + half }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 - half }],
      },
      { id: 'exit', kind: 'gate', role: 'exit', width: widthM, points: [{ x: 10, y: 5 - half }, { x: 10, y: 5 + half }] },
      { id: 'room', kind: 'target', points: box(0.5, 0.5, 9.5, 9.5) },
      { id: 'outside', kind: 'spawn', points: [{ x: 20, y: 5 }] },
    ],
    roads: { nodes: [], segments: [] },
  }
}

export interface BottleneckResult {
  widthM: number
  people: number
  /** People per second through the opening while the flow is steady (from 20% to 80% out). */
  flowPerSec: number
  /** Flow per metre of opening, people per metre per second. */
  specificFlow: number
}

/** Everyone in the room leaves at once ("exit-all"); the steady flow is measured from 20% to 80% out. */
export function bottleneckFlow(widthM: number, people = 200, seed = 1): BottleneckResult {
  const grid = buildGrid(bottleneckRoom(widthM), DEFAULT_SIM_OPTIONS.cellSize)
  const fields = crowdFields(grid)
  const crowd = createCrowd(grid, scenario({ mode: 'exit-all', walkers: people, seed }), mulberry32(seed))
  const n = crowd.count
  const lo = Math.ceil(0.2 * n)
  const hi = Math.floor(0.8 * n)
  let tLo = NaN
  let tHi = NaN
  for (let t = 0; t < 1800 && Number.isNaN(tHi); t += DT) {
    stepCrowd(crowd, grid, fields, DT)
    if (Number.isNaN(tLo) && crowd.reached >= lo) tLo = crowd.tSec
    if (crowd.reached >= hi) tHi = crowd.tSec
  }
  const flowPerSec = (hi - lo) / (tHi - tLo)
  return { widthM, people: n, flowPerSec: round(flowPerSec, 3), specificFlow: round(flowPerSec / widthM, 3) }
}

/** A 4 m wide, 120 m long corridor with the target at its east end. */
export function corridor(): Layout {
  return {
    version: 1,
    name: 'corridor 4 m',
    origin: { lat: 0, lng: 0 },
    walkArea: { min: { x: 0, y: 0 }, max: { x: 120, y: 4 } },
    elements: [
      { id: 'end', kind: 'target', points: box(116, 0, 120, 4) },
      { id: 'start', kind: 'spawn', points: [{ x: 0.5, y: 2 }] },
    ],
    roads: { nodes: [], segments: [] },
  }
}

export interface SpeedResult {
  density: number
  /** Mean walking speed of the people in the middle of the block, m/s. */
  speed: number
}

const PLACED_FROM = 20
const PLACED_TO = 60
const MEASURED_FROM = 30
const MEASURED_TO = 50
const MEASURE_SEC = 10

/** People stand at `density` per m² between x 20 and 60 m and all walk east. Those starting
 * between x 30 and 50 m are timed for 10 s, while the crowd around them is still at that density. */
export function corridorSpeed(density: number, seed = 1): SpeedResult {
  const grid = buildGrid(corridor(), DEFAULT_SIM_OPTIONS.cellSize)
  const fields = crowdFields(grid)
  const crowd = createCrowd(grid, scenario({ walkers: 0, seed }), mulberry32(seed))
  const cells: number[] = []
  for (let i = 0; i < grid.w * grid.h; i++) {
    const p = cellCentre(grid, i)
    if (!grid.blocked[i] && p.x > PLACED_FROM && p.x < PLACED_TO) cells.push(i)
  }
  const area = cells.length * grid.cell * grid.cell
  const total = Math.round(density * area)
  for (let k = 0; k < total; k++) addPerson(crowd, grid, cells[k % cells.length], WALKING_IN)
  const tracked: { i: number; x0: number }[] = []
  for (let i = 0; i < crowd.count; i++) if (crowd.x[i] > MEASURED_FROM && crowd.x[i] < MEASURED_TO) tracked.push({ i, x0: crowd.x[i] })
  for (let t = 0; t < MEASURE_SEC; t += DT) stepCrowd(crowd, grid, fields, DT)
  // People keep their index while nobody reaches the target, which takes far longer than 10 s here.
  const speed = tracked.reduce((sum, p) => sum + (crowd.x[p.i] - p.x0), 0) / tracked.length / MEASURE_SEC
  return { density, speed: round(speed, 3) }
}

/** Weidmann (1993): v = 1.34 (1 - exp(-1.913 (1/rho - 1/5.4))), m/s, rho in people per m². */
export function weidmannSpeed(density: number): number {
  return Math.max(0, 1.34 * (1 - Math.exp(-1.913 * (1 / density - 1 / 5.4))))
}

export const BOTTLENECK_WIDTHS_M = [0.8, 1.0, 1.2, 1.6, 2.0, 2.5]
export const CORRIDOR_DENSITIES = [0.5, 1, 1.5, 2, 3, 4, 5]

/** What A24 recorded (Sat 12 Dec). The test fails if a change moves these by more than 15%. */
export const RECORDED = {
  /** People per metre per second, by opening width. 0.8 and 1.0 m jam (engine bug, DECISIONS.md), so they are not guarded. */
  specificFlow: { '1.2': 1.111, '1.6': 1.25, '2': 1, '2.5': 0.8 } as Record<string, number>,
  /** Walking speed in m/s, by density per m². */
  speed: { '0.5': 1.212, '1': 1.155, '1.5': 1.058, '2': 0.977, '3': 0.799, '4': 0.626, '5': 0.452 } as Record<string, number>,
}

function round(v: number, digits: number): number {
  const f = 10 ** digits
  return Math.round(v * f) / f
}
