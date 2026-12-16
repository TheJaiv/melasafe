import type { Frame, Layout, RoadNetwork, Scenario, SimOptions, SimResult, Vec2 } from '../shared/types'
import { createCrowd, crowdFields, GOAL_TARGET, lookAgain, metresToTarget, SPREAD_EVERY_SEC, spreadField, stepCrowd, unloadPeople, type Crowd } from './crowd'
import type { Grid } from './grid'
import { buildGrid } from './grid'
import { ambulanceTrip, roadsNearVenue } from './ambulance'
import { densityPerPerson, MetricsTracker } from './metrics'
import { mulberry32 } from './rng'
import { carPositions, carsState, createTraffic, lotReports, roadLoad, stepTraffic, trafficIdle, type Traffic } from './traffic'

/** How often density is measured, in simulated seconds. */
const OBSERVE_SEC = 2
/** How often road load is sampled to find the busiest minute for the ambulance, in simulated seconds. */
const LOAD_SAMPLE_SEC = 60
/** Step used by fast runs (Fix it, batch data), which also record no frames. */
const FAST_STEP_SEC = 1

/** Cars cannot pass a stretch of road with more than this many people per m² on it. */
const BLOCKED_PER_M2 = 0.5
/** How long a stretch of road is checked as one, so a crowd on a long road still counts. */
const STRETCH_M = 20

export interface RunOptions extends SimOptions {
  /** End the run at the first time spent at crush-risk density (A40). `minutesAboveDanger` is then above 0, but no number of such a
   * run is its whole value: only for "is this crowd safe, yes or no". */
  stopAtDanger?: boolean
}

/** Runs a whole event. `onProgress` gets 0 to 1. `onFirstDanger` hears when and where crush-risk density
 * was first reached, if it ever was. */
export function runSimulation(
  layout: Layout,
  scenario: Scenario,
  options: RunOptions,
  onProgress?: (fraction: number) => void,
  onFirstDanger?: (first: { tSec: number; at: Vec2 }) => void,
): SimResult {
  const grid = buildGrid(layout, options.cellSize)
  const fields = crowdFields(grid)
  const usual = fields[GOAL_TARGET]
  const metres = grid.walkCost ? metresToTarget(grid) : usual
  let nextSpread = SPREAD_EVERY_SEC
  const crowd = createCrowd(grid, scenario, mulberry32(scenario.seed))
  // Its own random numbers, so adding cars does not change who walks where.
  const traffic = createTraffic(layout.roads, layout, scenario, mulberry32(scenario.seed ^ 0x9e3779b9))
  const roadStretches = stretchesOf(layout.roads, grid)
  // The people in cars are still to come, until they get out.
  crowd.waiting += traffic.peopleIn
  let strandedSeen = 0
  const tracker = new MetricsTracker()
  const frames: Frame[] = []
  const nearVenue = roadsNearVenue(layout)
  let busiest: { atMin: number; load: Record<string, number>; level: number } | null = null
  let nextLoadSample = 0

  const dt = options.fast ? FAST_STEP_SEC : options.dtSec
  const steps = Math.ceil((scenario.durationMin * 60) / dt)
  let nextObserve = 0
  let nextFrame = 0
  for (let k = 0; k <= steps; k++) {
    const t = k * dt
    if (k > 0) {
      const { unloads } = stepTraffic(traffic, dt, blockedRoads(roadStretches, crowd))
      for (const u of unloads) unloadPeople(crowd, grid, metres, u.at, u.people)
      crowd.waiting -= traffic.strandedPeople - strandedSeen
      strandedSeen = traffic.strandedPeople
      if (scenario.spreadToFreeGates && !crowd.exitAll && t >= nextSpread) {
        // People look at the queues again and may pick another gate (A36).
        nextSpread += SPREAD_EVERY_SEC
        const now = spreadField(crowd, grid) ?? usual
        if (now !== fields[GOAL_TARGET]) {
          fields[GOAL_TARGET] = now
          lookAgain(crowd)
        }
      }
      stepCrowd(crowd, grid, fields, dt, metres)
    }

    if (t >= nextLoadSample) {
      nextLoadSample += LOAD_SAMPLE_SEC
      const load = roadLoad(traffic)
      const level = Math.max(0, ...Object.entries(load).filter(([id]) => nearVenue.has(id)).map(([, v]) => v))
      if (!busiest || level > busiest.level) busiest = { atMin: Math.round(t / 6) / 10, load, level }
    }
    const observing = t >= nextObserve || k === steps
    const recording = !options.fast && t >= nextFrame
    if (observing || recording) {
      const density = densityPerPerson(crowd, grid)
      if (observing) {
        tracker.observe(t, crowd, grid, carsState(traffic), density)
        nextObserve += OBSERVE_SEC
        if (options.stopAtDanger && tracker.hadDanger) break
      }
      if (recording) {
        frames.push(frameOf(t, crowd, density, traffic))
        nextFrame += options.frameEverySec
      }
    }
    if (onProgress && k % Math.max(1, Math.floor(steps / 100)) === 0) onProgress(k / Math.max(1, steps))
    // Everyone has come and gone, and no car is still on the road, so nothing more can happen.
    if (options.fast && crowd.count === 0 && crowd.waiting === 0 && trafficIdle(traffic)) break
  }
  onProgress?.(1)
  if (tracker.firstDanger) onFirstDanger?.(tracker.firstDanger)

  const result: SimResult = { metrics: tracker.result(), frames, lots: lotReports(traffic), overflowCars: traffic.overflowCars }
  const ambulance = ambulanceTrip(layout, busiest?.load ?? {}, busiest?.atMin ?? 0)
  if (ambulance) result.ambulance = ambulance
  if (scenario.spreadToFreeGates && !crowd.exitAll) {
    const byGate = Object.fromEntries(Object.entries(grid.gateCells).map(([id, cells]) => [id, cells.reduce((sum, c) => sum + crowd.through[c], 0)]))
    result.gateEntries = { people: crowd.reached, byGate }
  }
  const full = fullPlaces(grid, crowd)
  if (full.length > 0) result.full = full
  const warnings = [...warningsFor(layout, grid, crowd, traffic.stranded), ...full.map((f) => fullWarning(f, scenario.startClock))]
  if (warnings.length > 0) result.warnings = warnings
  return result
}

function frameOf(tSec: number, crowd: Crowd, peopleDensity: Float32Array, traffic: Traffic): Frame {
  const people = new Float32Array(crowd.count * 2)
  for (let i = 0; i < crowd.count; i++) {
    people[i * 2] = crowd.x[i]
    people[i * 2 + 1] = crowd.y[i]
  }
  return { tSec, people, cars: carPositions(traffic), peopleDensity, roadLoad: roadLoad(traffic) }
}

/** Plain-English reasons the result may not mean much. */
function warningsFor(layout: Layout, grid: Grid, crowd: Crowd, strandedCars: number): string[] {
  const warnings: string[] = []
  if (grid.targetCells.length === 0) warnings.push('There is no darshan area or other target for people to reach.')
  else if (crowd.stuck > 0) {
    warnings.push(`${crowd.stuck} people had no way through. Check that walls and gates leave a path in and out.`)
  }
  if (strandedCars > 0) warnings.push(`${strandedCars} cars had no road to reach a drop-off or parking. Check that the roads reach the edge of the map.`)
  // An exit-all run starts with everyone on the target, so it needs no arrival point.
  if (!crowd.exitAll && !layout.elements.some((e) => e.kind === 'spawn')) warnings.push('There is no point where people on foot arrive.')
  return warnings
}

/** The places that filled up (A37), and how many people had not got in by the end: those on the map and those with no room on it. */
function fullPlaces(grid: Grid, crowd: Crowd): NonNullable<SimResult['full']> {
  return (grid.places?.list ?? []).flatMap(({ label, capacity }, p) =>
    crowd.fullAt[p] < 0 ? [] : [{ ...(label !== undefined && { label }), capacity, atMin: Math.round(crowd.fullAt[p] / 6) / 10, outside: crowd.waiting }],
  )
}

/** "The hall was full (100 people) at 2:04 PM. 200 people were still outside at the end." */
function fullWarning({ label, capacity, atMin, outside }: NonNullable<SimResult['full']>[number], startClock?: string): string {
  const n = (v: number) => v.toLocaleString('en-IN')
  const start = /^(\d{1,2}):(\d{2})$/.exec(startClock ?? '')
  const t = start ? (Number(start[1]) * 60 + Number(start[2]) + Math.round(atMin)) % 1440 : 0
  const when = start
    ? `at ${Math.floor(t / 60) % 12 || 12}:${String(t % 60).padStart(2, '0')} ${t < 720 ? 'AM' : 'PM'}`
    : `after ${Math.round(atMin)} minutes`
  return `${label ?? 'The place people go to'} was full (${n(capacity)} people) ${when}. ${n(outside)} people were still outside at the end.`
}

// ---------------------------------------------------------------- people on roads

interface RoadStretches {
  id: string
  /** Walkable cells under each stretch of the road, and their area in m². */
  stretches: { cells: Int32Array; area: number }[]
}

/** The cells under each road that passes through the walk area, in stretches of about 20 m. */
function stretchesOf(roads: RoadNetwork, grid: Grid): RoadStretches[] {
  const found: RoadStretches[] = []
  for (const segment of roads.segments) {
    const half = Math.max(2, segment.lanes * 1.75) // half the width of the road, m
    const pieces = segment.points.slice(1).map((b, i) => ({ a: segment.points[i], b, length: Math.hypot(b.x - segment.points[i].x, b.y - segment.points[i].y) }))
    const total = pieces.reduce((sum, piece) => sum + piece.length, 0)
    if (total === 0) continue
    const count = Math.max(1, Math.round(total / STRETCH_M))
    const cellSets = Array.from({ length: count }, () => new Set<number>())
    let before = 0
    for (const { a, b, length } of pieces) {
      const samples = Math.max(1, Math.ceil(length / (grid.cell / 2)))
      for (let s = 0; s <= samples; s++) {
        const p = { x: a.x + ((b.x - a.x) * s) / samples, y: a.y + ((b.y - a.y) * s) / samples }
        const set = cellSets[Math.min(count - 1, Math.floor(((before + (length * s) / samples) / total) * count))]
        const col0 = Math.max(0, Math.floor((p.x - half - grid.origin.x) / grid.cell))
        const col1 = Math.min(grid.w - 1, Math.floor((p.x + half - grid.origin.x) / grid.cell))
        const row0 = Math.max(0, Math.floor((p.y - half - grid.origin.y) / grid.cell))
        const row1 = Math.min(grid.h - 1, Math.floor((p.y + half - grid.origin.y) / grid.cell))
        for (let row = row0; row <= row1; row++) {
          for (let col = col0; col <= col1; col++) {
            const c = row * grid.w + col
            if (grid.blocked[c]) continue
            const x = grid.origin.x + (col + 0.5) * grid.cell
            const y = grid.origin.y + (row + 0.5) * grid.cell
            if (Math.hypot(x - p.x, y - p.y) <= half) set.add(c)
          }
        }
      }
      before += length
    }
    const stretches = cellSets
      .filter((set) => set.size > 0)
      .map((set) => ({ cells: Int32Array.from(set), area: set.size * grid.cell * grid.cell }))
    if (stretches.length > 0) found.push({ id: segment.id, stretches })
  }
  return found
}

/** The roads with a crowd on them, which cars cannot get through. */
function blockedRoads(roads: RoadStretches[], crowd: Crowd): Set<string> {
  const blocked = new Set<string>()
  for (const { id, stretches } of roads) {
    for (const { cells, area } of stretches) {
      let people = 0
      for (let i = 0; i < cells.length; i++) people += crowd.inCell[cells[i]]
      if (people > BLOCKED_PER_M2 * area) {
        blocked.add(id)
        break
      }
    }
  }
  return blocked
}
