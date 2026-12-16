import type { Scenario, Vec2 } from '../shared/types'
import { distanceField } from './field'
import { cellCentre, lineCells, type Grid, type Places } from './grid'

// People on foot. Each person steps towards their goal down a distance field,
// slows down as the space around them fills, and waits when the next cell is full.

export const WALK_SPEED = 1.34 // m/s with nobody around
export const MAX_PER_M2 = 8 // no more people fit in a square metre
const SLOWEST = 0.05 // share of WALK_SPEED kept in a packed crowd
export const DWELL_SEC = 5 * 60 // time spent at the target
const SPAWN_SPREAD_M = 3 // visitors appear within this distance of a spawn point
const SEES_TARGET_M = 30 // this close, people head for their own spot if they can see it
const FAN_OUT = 0.8 // how far people stray from the shortest way: up to 0.32 rad, 18 degrees
const START_PER_M2 = 4 // exit-all: how tightly people stand at the start

// Spreading to free gates (A36), all assumptions: people look again every half minute, and a metre through a crowd of
// d people per m² puts them off like 1 + SPREAD_COST * (d - SPREAD_FROM_PER_M2) metres of open ground.
export const SPREAD_EVERY_SEC = 30
export const SPREAD_FROM_PER_M2 = 2
export const SPREAD_COST = 2

const NOT_WAITING = -1 // values of waitTo
const SETTLED = -2

/** Index into the `fields` array given to stepCrowd. */
export const GOAL_TARGET = 0
export const GOAL_EXIT = 1

export const WALKING_IN = 0
export const DWELLING = 1
export const LEAVING = 2

/** The ways inside places with walls round them (B37). A hostel is often an L or a C: the straight line to a spot in the other wing
 * runs into a wall. So people head for the meeting point nearest their spot, round the corners, until they can see the spot. */
interface Inside {
  /** Metres to each meeting point, walking inside the place only; Infinity elsewhere. */
  to: Float32Array[]
  /** 1 + the meeting point for each cell; 0 outside such places. */
  of: Uint8Array
}

/** Meeting points are this far apart, at most MAX_MEETING_POINTS in a place. */
const MEETING_POINT_M = 15
const MAX_MEETING_POINTS = 16

function waysInside(grid: Grid): Inside | undefined {
  if (!grid.walledTargets) return undefined
  const ways: Inside = { to: [], of: new Uint8Array(grid.w * grid.h) }
  for (const cells of grid.walledTargets) {
    if (cells.length === 0) continue
    const blocked = new Uint8Array(grid.blocked.length).fill(1)
    for (const c of cells) if (!grid.blocked[c]) blocked[c] = 0
    const place = { ...grid, blocked }
    const nearest = new Float32Array(grid.blocked.length).fill(Infinity)
    // The next point is always the cell farthest from those so far, so every wing gets one.
    let next = cells.find((c) => !blocked[c])
    for (let k = 0; k < MAX_MEETING_POINTS && next !== undefined && ways.to.length < 255; k++) {
      const metres = distanceField(place, [next])
      ways.to.push(metres)
      let farthest = MEETING_POINT_M
      next = undefined
      for (const c of cells) {
        if (blocked[c]) continue
        if (metres[c] < nearest[c] || ways.of[c] === 0) {
          nearest[c] = Math.min(nearest[c], metres[c])
          if (metres[c] !== Infinity) ways.of[c] = ways.to.length
        }
        if (nearest[c] > farthest) {
          farthest = nearest[c]
          next = c
        }
      }
    }
  }
  return ways
}

export interface Crowd {
  /** Positions in local metres. Only the first `count` entries of each array are people. */
  x: Float32Array
  y: Float32Array
  goal: Uint8Array
  state: Uint8Array
  /** People in the walk area now. */
  count: number

  tSec: number
  /** People who got to the target, or got out in an exit-all run. */
  reached: number
  lastReachedSec: number
  /** People still to appear or still on the way. */
  waiting: number
  /** People dropped because no route exists from where they stand. */
  stuck: number

  // Internal: per person.
  cell: Int32Array
  offX: Float32Array // where in a cell this person aims, so dots don't line up
  offY: Float32Array
  spot: Int32Array // the target cell this person heads for once inside the target
  seesSpot: Uint8Array
  leaveAt: Float32Array
  turnCos: Float64Array // the personal angle they stray by, see FAN_OUT
  turnSin: Float64Array
  // Someone waiting at a full cell does not need working out again until a cell around them changes.
  waitTo: Int32Array // the full cell they wait at, SETTLED on their spot, or NOT_WAITING
  waitSince: Uint32Array // `changes` of their cell when they began to wait
  // Internal: per cell.
  inCell: Uint16Array
  changes: Uint32Array // how often the number of people in the 3 x 3 cells around has changed
  nearGate: Uint8Array // 1 in the 3 x 3 cells around a gate cell
  // Who is standing still, one per cell and goal (index: cell * 2 + goal), in which step.
  stopped: Int32Array
  stoppedStep: Int32Array
  step: number
  openArea: Float32Array // walkable m² in the 3 x 3 cells around each cell
  gatePass: Float32Array // people each gate cell can still let in; NaN away from gates
  /** People each rate-limited target can still let in now (A21), by the index in grid.targetEntry. */
  targetPass: Float64Array
  // Places that hold only so many (A37), by their index in grid.places; empty when there are none.
  /** People who have got into each place. They stay. */
  inPlace: Int32Array
  /** When each place filled up, seconds; -1 while it has room. */
  fullAt: Float64Array
  // Internal: how many more may step into each place, and through the gates into each area, in this step.
  placeRoom: Float64Array
  areaRoom: Float64Array
  /** People walking in who have stepped into each gate cell from outside the gate (A36). */
  through: Uint32Array
  // Internal: arrivals.
  exitAll: boolean
  arrivals: Float64Array // seconds, sorted
  nextArrival: number
  spawnAreas: number[][]
  /** The part of the arrivals for each spawn area (A35); undefined when they all get the same. */
  spawnParts: number[] | undefined
  targetCells: number[]
  inside: Inside | undefined
  /** People just out of a car, waiting for room to appear at their drop-off. */
  kerb: { area: number[]; people: number }[]
  /** Where people unloaded at a point appear, by `x,y` of the point. */
  kerbAreas: Map<string, number[]>
  rng: () => number
}

/** Distance fields in GOAL_TARGET, GOAL_EXIT order. People walk in only through
 * entry gates and out only through exit gates. */
export function crowdFields(grid: Grid): Float32Array[] {
  // A venue with no exit gate is open ground: people leave the way they came.
  const ways = grid.exitCells.length > 0 ? grid.exitCells : grid.spawnCells
  return [
    distanceField(closing(grid, grid.exitCells, grid.entryCells), grid.targetCells, grid.walkCost),
    distanceField(closing(grid, grid.entryCells, grid.exitCells), ways, grid.walkCost),
  ]
}

/** Real metres to the target, where the target field counts open ground as longer (A38). */
export const metresToTarget = (grid: Grid): Float32Array => distanceField(closing(grid, grid.exitCells, grid.entryCells), grid.targetCells)

/** The grid with the gates in `cells` shut, except those also in `keep`. */
function closing(grid: Grid, cells: number[], keep: number[]): Grid {
  const blocked = grid.blocked.slice()
  for (const c of cells) blocked[c] = 1
  for (const c of keep) blocked[c] = 0
  return { ...grid, blocked }
}

/** Where people going in should head now, with the crowd as it stands (A36): the target field again, but a packed cell
 * counts as a longer walk. Null while nowhere is crowded enough to matter. Call `lookAgain` after using a new one. */
export function spreadField(crowd: Crowd, grid: Grid): Float32Array | null {
  const { w, h } = grid
  const weight = grid.walkCost ? grid.walkCost.slice() : new Float32Array(w * h).fill(1)
  let crowded = false
  for (let c = 0; c < weight.length; c++) {
    if (crowd.inCell[c] === 0) continue
    const col = c % w
    const density = around(crowd.inCell, w, h, col, (c - col) / w) / crowd.openArea[c]
    if (density <= SPREAD_FROM_PER_M2) continue
    weight[c] *= 1 + SPREAD_COST * (density - SPREAD_FROM_PER_M2)
    crowded = true
  }
  return crowded ? distanceField(closing(grid, grid.exitCells, grid.entryCells), grid.targetCells, weight) : null
}

/** The way to go has changed: everyone waiting at a full cell works out their next step again. */
export function lookAgain(crowd: Crowd): void {
  for (let i = 0; i < crowd.count; i++) if (crowd.waitTo[i] !== SETTLED) crowd.waitTo[i] = NOT_WAITING
}

export function createCrowd(grid: Grid, scenario: Scenario, rng: () => number): Crowd {
  const exitAll = scenario.mode === 'exit-all'
  const n = Math.max(0, Math.floor(scenario.walkers))
  const crowd: Crowd = {
    x: new Float32Array(n),
    y: new Float32Array(n),
    goal: new Uint8Array(n),
    state: new Uint8Array(n),
    count: 0,
    tSec: 0,
    reached: 0,
    lastReachedSec: 0,
    waiting: 0,
    stuck: 0,
    cell: new Int32Array(n),
    offX: new Float32Array(n),
    offY: new Float32Array(n),
    spot: new Int32Array(n),
    seesSpot: new Uint8Array(n),
    leaveAt: new Float32Array(n),
    turnCos: new Float64Array(n),
    turnSin: new Float64Array(n),
    waitTo: new Int32Array(n),
    waitSince: new Uint32Array(n),
    inCell: new Uint16Array(grid.w * grid.h),
    changes: new Uint32Array(grid.w * grid.h),
    nearGate: new Uint8Array(grid.w * grid.h),
    stopped: new Int32Array(grid.w * grid.h * 2),
    stoppedStep: new Int32Array(grid.w * grid.h * 2),
    step: 0,
    openArea: openAreas(grid),
    gatePass: new Float32Array(grid.w * grid.h).fill(NaN),
    targetPass: new Float64Array(grid.targetRates?.length ?? 0).fill(1),
    inPlace: new Int32Array(grid.places?.list.length ?? 0),
    fullAt: new Float64Array(grid.places?.list.length ?? 0).fill(-1),
    placeRoom: new Float64Array(grid.places?.list.length ?? 0),
    areaRoom: new Float64Array(grid.places?.areas.length ?? 0),
    through: new Uint32Array(grid.w * grid.h),
    exitAll,
    arrivals: exitAll ? new Float64Array(0) : arrivalTimes(scenario, n, true),
    nextArrival: 0,
    spawnAreas: grid.spawnCells.map((c) => spawnArea(grid, c)),
    spawnParts: grid.spawnParts,
    targetCells: grid.targetCells,
    inside: waysInside(grid),
    kerb: [],
    kerbAreas: new Map(),
    rng,
  }
  for (const c of grid.gateFlow.keys()) {
    crowd.gatePass[c] = 1
    for (const n of cellsAround(grid.w, grid.h, c)) crowd.nearGate[n] = 1
  }
  // A queue at a rate-limited target moves on as time passes, with no change around, like a gate.
  for (const c of grid.targetEntry?.keys() ?? []) for (const n of cellsAround(grid.w, grid.h, c)) crowd.nearGate[n] = 1
  // So does the crowd at a place that may fill up (A37): it waits at the gate or at the edge, not at a full cell.
  if (grid.places) {
    const { placeOf } = grid.places
    for (let c = 0; c < placeOf.length; c++) {
      if (placeOf[c] === 0) continue
      const near = cellsAround(grid.w, grid.h, c)
      if (near.some((n) => placeOf[n] !== placeOf[c])) for (const n of near) crowd.nearGate[n] = 1
    }
  }
  if (exitAll) {
    const exitField = crowdFields(grid)[GOAL_EXIT]
    // A holding plan in an everyone-leaves run (A23's releaseBatch, D03): people wait where they stand,
    // on the target, and leave `size` at a time every `everyMin` minutes.
    const batch = scenario.releaseBatch
    const held = batch !== undefined && batch.size > 0 && batch.everyMin > 0
    for (const [k, c] of startingCells(grid, exitField, n).entries()) {
      const releaseSec = held ? Math.floor(k / batch.size) * batch.everyMin * 60 : 0
      addPerson(crowd, grid, c, releaseSec > 0 ? DWELLING : LEAVING)
      if (releaseSec > 0) {
        crowd.spot[crowd.count - 1] = c
        crowd.leaveAt[crowd.count - 1] = releaseSec
      }
    }
    // No way out from anywhere they stand (every gate is entry only, or a wall is in the way): nobody is in the run, so say so, or an
    // empty venue reads as a safe one.
    if (crowd.count === 0) crowd.stuck = n
  }
  crowd.waiting = exitAll ? crowd.count : n
  return crowd
}

/** Move everyone on by dtSec. `fields` comes from crowdFields; with spreading on (A36) the target field may be one from
 * `spreadField`, and `metres` is then the plain one, for how far the target really is. */
export function stepCrowd(crowd: Crowd, grid: Grid, fields: Float32Array[], dtSec: number, metres = fields[GOAL_TARGET]): void {
  // Nobody may cross more than one cell at a time, or they could jump a wall.
  const substeps = Math.max(1, Math.ceil((WALK_SPEED * dtSec) / (0.9 * grid.cell)))
  for (let k = 0; k < substeps; k++) {
    crowd.tSec += dtSec / substeps
    arrive(crowd, grid, fields[GOAL_TARGET])
    moveAll(crowd, grid, fields, dtSec / substeps, metres)
  }
}

/** Works out how many more each place, and each area behind gates, may take (A37): its capacity less the people who got in and
 * those on their way in who are already past the gate. */
function countRoom(crowd: Crowd, { list, placeOf, areas, areaOf }: Places): void {
  const { placeRoom, areaRoom } = crowd
  for (let p = 0; p < list.length; p++) placeRoom[p] = list[p].capacity
  for (let a = 0; a < areas.length; a++) areaRoom[a] = areas[a]
  for (let i = 0; i < crowd.count; i++) {
    const c = crowd.cell[i]
    if (crowd.state[i] === LEAVING) continue
    if (placeOf[c] > 0) placeRoom[placeOf[c] - 1]--
    if (areaOf[c] > 0) areaRoom[areaOf[c] - 1]--
  }
}

/** People per cell at which the cell is full. */
function cellLimit(grid: Grid): number {
  return Math.max(1, Math.floor(MAX_PER_M2 * grid.cell * grid.cell))
}

function moveAll(crowd: Crowd, grid: Grid, fields: Float32Array[], dt: number, metres: Float32Array): void {
  const { w, h, cell: size, origin } = grid
  const limit = cellLimit(grid)
  const { inCell } = crowd
  const { gatePass, changes, nearGate, stopped, stoppedStep } = crowd
  const slopes = fields.map((field) => slopeOf(field, w, h))
  const step = ++crowd.step
  const stop = (i: number) => {
    const key = crowd.cell[i] * 2 + crowd.goal[i]
    stopped[key] = i
    stoppedStep[key] = step
  }
  for (const [c, rate] of grid.gateFlow) gatePass[c] = Math.min(Math.max(1, rate * dt), gatePass[c] + rate * dt)
  /** Stepping into a gate from outside it takes one pass; gates only give out so many a second. */
  const canPass = (from: number, to: number) => !(gatePass[to] < 1) || grid.gateFlow.has(from)
  // Rate-limited targets (A21): someone walking in may step onto the target from outside only
  // while it has a place to give; people leaving are not counted.
  const { targetPass } = crowd
  const targetEntry = grid.targetEntry
  const rates = grid.targetRates ?? []
  for (let k = 0; k < rates.length; k++) targetPass[k] = Math.min(Math.max(1, rates[k] * dt), targetPass[k] + rates[k] * dt)
  const onTarget = fields[GOAL_TARGET]
  const { placeRoom, areaRoom } = crowd
  const places = grid.places
  if (places) countRoom(crowd, places)
  /** Whether someone walking in may step from `from` to `to`: not into a full place, nor through a gate that leads only to full ones. */
  const hasRoom = (from: number, to: number) => {
    if (!places) return true
    const p = places.placeOf[to]
    if (p > 0 && places.placeOf[from] !== p && placeRoom[p - 1] < 1) return false
    const a = places.areaOf[to]
    return !(a > 0 && places.areaOf[from] !== a && areaRoom[a - 1] < 1)
  }
  const takeRoom = (from: number, to: number) => {
    if (!places) return
    const { placeOf, areaOf } = places
    if (placeOf[to] !== placeOf[from]) {
      if (placeOf[to] > 0) placeRoom[placeOf[to] - 1]--
      if (placeOf[from] > 0) placeRoom[placeOf[from] - 1]++
    }
    if (areaOf[to] !== areaOf[from]) {
      if (areaOf[to] > 0) areaRoom[areaOf[to] - 1]--
      if (areaOf[from] > 0) areaRoom[areaOf[from] - 1]++
    }
  }
  let walkingIn = false // of the person being moved
  /** The target, if stepping from `from` to `to` walks onto a rate-limited target from outside; else -1. */
  const servedBy = (from: number, to: number) => {
    if (!walkingIn || rates.length === 0 || onTarget[from] === 0) return -1
    return targetEntry!.get(to) ?? -1
  }
  const canGo = (from: number, to: number) => {
    if (!canPass(from, to)) return false
    if (walkingIn && !hasRoom(from, to)) return false
    const k = servedBy(from, to)
    return k < 0 || targetPass[k] >= 1
  }

  for (let i = 0; i < crowd.count; i++) {
    const here = crowd.cell[i]
    walkingIn = crowd.state[i] === WALKING_IN
    if (crowd.state[i] === DWELLING && crowd.tSec >= crowd.leaveAt[i]) {
      crowd.state[i] = LEAVING
      crowd.goal[i] = GOAL_EXIT
      crowd.waitTo[i] = NOT_WAITING
    }
    const waitTo = crowd.waitTo[i]
    if (waitTo !== NOT_WAITING) {
      // Nothing around has changed and nobody has come the other way: still waiting.
      const stays = waitTo === SETTLED || (crowd.waitSince[i] === changes[here] && stoppedStep[waitTo * 2 + 1 - crowd.goal[i]] !== step)
      if (stays) {
        stop(i)
        continue
      }
      crowd.waitTo[i] = NOT_WAITING
    }
    let dwelling = crowd.state[i] === DWELLING
    let field = fields[crowd.goal[i]]
    // In a place with walls and corners (B37), someone inside who cannot see their spot walks round to it like anyone else.
    const inside = dwelling && crowd.inside && here !== crowd.spot[i] ? crowd.inside.of[crowd.spot[i]] : 0
    if (inside > 0 && crowd.seesSpot[i] === 0) {
      const way = crowd.inside!.to[inside - 1]
      if (way[here] === 0 || way[here] === Infinity) crowd.spot[i] = here // at the meeting point and still not in sight: stay here
      else {
        dwelling = false
        field = way
      }
    }
    const distance = field[here]

    if (!dwelling && (distance === 0 || distance === Infinity)) {
      if (distance === Infinity) {
        crowd.stuck++
        if (crowd.state[i] === WALKING_IN || crowd.exitAll) crowd.waiting--
      } else if (crowd.state[i] === WALKING_IN || crowd.exitAll) {
        crowd.reached++
        crowd.waiting--
        crowd.lastReachedSec = crowd.tSec
      }
      if (distance === 0 && crowd.state[i] === WALKING_IN) {
        crowd.state[i] = DWELLING
        crowd.leaveAt[i] = crowd.tSec + DWELL_SEC
        const place = places ? places.placeOf[here] - 1 : -1
        if (place >= 0) {
          crowd.leaveAt[i] = Infinity // a full stadium does not empty as it fills
          if (++crowd.inPlace[place] >= places!.list[place].capacity && crowd.fullAt[place] < 0) crowd.fullAt[place] = crowd.tSec
        }
      } else {
        remove(crowd, grid, i)
        i-- // the last person now sits at i and still has to move
      }
      continue
    }

    const col = here % w
    const row = (here - col) / w
    let next = -1
    let ux = 0 // the way this person wants to go
    let uy = 0
    let straightOn = -1 // the neighbour in that direction
    if (dwelling && here === crowd.spot[i]) {
      next = here
    } else {
      // Walk downhill on the distance field, or straight to a spot in plain sight.
      const direct = dwelling || (crowd.state[i] === WALKING_IN && crowd.seesSpot[i] === 1)
      if (direct) {
        const spotCol = crowd.spot[i] % w
        ux = spotCol - col
        uy = (crowd.spot[i] - spotCol) / w - row
      } else {
        // Straight down the slope, give or take a personal angle so people fan out.
        const { x: slopeX, y: slopeY } = inside > 0 && field !== fields[crowd.goal[i]] ? slopeOf(field, w, h) : slopes[crowd.goal[i]]
        const cos = crowd.turnCos[i]
        const sin = crowd.turnSin[i]
        ux = slopeX[here] * cos - slopeY[here] * sin
        uy = slopeX[here] * sin + slopeY[here] * cos
      }
      const length = Math.hypot(ux, uy) || 1
      ux /= length
      uy /= length
      // Pick the neighbour that gets us closer fastest and is not too full.
      let best = 0
      let nearest = 0
      let straightest = 0
      let fallback = -1
      let sidestep = -1
      let emptiest = inCell[here] - 1 // only worth it if clearly emptier than here
      for (let dr = -1; dr <= 1; dr++) {
        const r = row + dr
        if (r < 0 || r >= h) continue
        for (let dc = -1; dc <= 1; dc++) {
          const c = col + dc
          if (c < 0 || c >= w) continue
          const n = r * w + c
          if (field[n] === Infinity || (dwelling && field[n] !== 0)) continue
          const diagonal = dr !== 0 && dc !== 0
          const stepLength = diagonal ? Math.SQRT2 : 1
          const ahead = dc * ux + dr * uy
          const rise = field[n] - distance
          if (!(ahead > 0) || (!direct && rise >= 0)) {
            // Level ground, for spreading sideways along a gate or queue.
            if (!direct && rise < size / 2 && !diagonal && inCell[n] < emptiest && canGo(here, n)) {
              emptiest = inCell[n]
              sidestep = n
            }
            continue
          }
          if (diagonal && (field[row * w + c] === Infinity || field[r * w + col] === Infinity)) continue
          // With nowhere free, push straight ahead: a diagonal would only
          // press against the full cell beside us.
          const push = diagonal ? ahead / 100 : ahead
          if (push > nearest) {
            nearest = push
            fallback = n
          }
          if (ahead / stepLength > straightest) {
            straightest = ahead / stepLength
            straightOn = n
          }
          const pull = canGo(here, n) ? (ahead / stepLength) * (1 - inCell[n] / limit) : 0
          if (pull > best) {
            best = pull
            next = n
          }
        }
      }
      if (next < 0) next = sidestep >= 0 ? sidestep : fallback
    }
    if (next < 0) continue

    let dx = ux
    let dy = uy
    if (next !== straightOn || next === crowd.spot[i]) {
      // Stepping aside, or onto our own spot: aim at that cell. Walkers aim at
      // its far side, so a long step is never cut short.
      const nextCol = next % w
      const nextRow = (next - nextCol) / w
      const past = dwelling ? 0 : 0.5
      dx = origin.x + (nextCol + 0.5 + crowd.offX[i] + past * (nextCol - col)) * size - crowd.x[i]
      dy = origin.y + (nextRow + 0.5 + crowd.offY[i] + past * (nextRow - row)) * size - crowd.y[i]
    }
    const away = Math.hypot(dx, dy)
    if (away < 1e-3) {
      if (dwelling && here === crowd.spot[i]) crowd.waitTo[i] = SETTLED
      stop(i)
      continue
    }
    const crowding = Math.max(0, around(inCell, w, h, col, row) - 1) / crowd.openArea[here]
    const speed = WALK_SPEED * Math.min(1, Math.max(SLOWEST, 1 - crowding / MAX_PER_M2))
    const onSpot = dwelling && next === crowd.spot[i]
    const k = onSpot ? Math.min(1, (speed * dt) / away) : (speed * dt) / away

    // Straight on; failing that, slide along one axis. A slide is also tried when the
    // straight step would end in a full cell we did not pick: someone pressed against the
    // edge of their cell, turned a little sideways, would otherwise push into the full cell
    // beside them for ever while the gate straight ahead stays empty (A27).
    const sx = Math.fround(crowd.x[i] + dx * k)
    const sy = Math.fround(crowd.y[i] + dy * k)
    const free = (c: number) => c === here || c === next || (inCell[c] < limit && canGo(here, c))
    let nx = sx
    let ny = sy
    let to = cellOf(grid, nx, ny)
    if (!mayEnter(field, dwelling, to) || !free(to)) {
      const slides: [number, number][] = [
        [sx, crowd.y[i]],
        [crowd.x[i], sy],
      ]
      const slide = slides.find(([x, y]) => {
        const c = cellOf(grid, x, y)
        return mayEnter(field, dwelling, c) && free(c)
      })
      if (slide) {
        ;[nx, ny] = slide
        to = cellOf(grid, nx, ny)
      } else if (!mayEnter(field, dwelling, to)) {
        // No free way: keep the old wall slide, so the full-cell rules below decide.
        ny = crowd.y[i]
        to = cellOf(grid, nx, ny)
        if (!mayEnter(field, dwelling, to)) {
          nx = crowd.x[i]
          ny = sy
          to = cellOf(grid, nx, ny)
          if (!mayEnter(field, dwelling, to)) continue
        }
      }
    }

    if (to !== here && (inCell[to] >= limit || !canGo(here, to))) {
      // Full. If someone there is going the other way and stuck too, the two
      // squeeze past each other. Otherwise wait.
      const theirGoal = 1 - crowd.goal[i]
      const key = to * 2 + theirGoal
      const other = stoppedStep[key] === step ? stopped[key] : undefined
      const theirs = fields[theirGoal]
      // The other person steps from `to` onto `here`: if that walks them onto a rate-limited
      // target from outside, it takes one of its places too (A21).
      const otherServed =
        other !== undefined && crowd.state[other] === WALKING_IN && rates.length > 0 && onTarget[to] !== 0 ? (targetEntry!.get(here) ?? -1) : -1
      if (
        other === undefined ||
        !canGo(here, to) ||
        !(theirs[here] < theirs[to] || theirs[here] === 0) ||
        (otherServed >= 0 && targetPass[otherServed] < 1) ||
        (crowd.state[other] === WALKING_IN && !hasRoom(to, here))
      ) {
        // Gates let people in as time passes, so there the wait can end with no change around.
        if (!nearGate[here]) {
          crowd.waitTo[i] = to
          crowd.waitSince[i] = changes[here]
        }
        stop(i)
        continue
      }
      stoppedStep[key] = 0
      if (otherServed >= 0) targetPass[otherServed]--
      if (crowd.state[other] === WALKING_IN) {
        takeRoom(to, here)
        if (grid.gateFlow.has(here) && !grid.gateFlow.has(to)) crowd.through[here]++
      }
      crowd.waitTo[other] = NOT_WAITING
      crowd.x[other] = crowd.x[i]
      crowd.y[other] = crowd.y[i]
      crowd.cell[other] = here
      changeCount(crowd, w, h, here, 1)
      changeCount(crowd, w, h, to, -1)
      if (!grid.gateFlow.has(to)) gatePass[here]--
    }
    crowd.x[i] = nx
    crowd.y[i] = ny
    if (to !== here) {
      changeCount(crowd, w, h, here, -1)
      changeCount(crowd, w, h, to, 1)
      if (!grid.gateFlow.has(here)) gatePass[to]--
      const served = servedBy(here, to)
      if (served >= 0) targetPass[served]--
      if (walkingIn) {
        takeRoom(here, to)
        if (grid.gateFlow.has(to) && !grid.gateFlow.has(here)) crowd.through[to]++
      }
      crowd.cell[i] = to
      if (crowd.state[i] === WALKING_IN && metres[to] < SEES_TARGET_M) {
        // Checked on every new cell, not just until first seen: someone nudged to the far side
        // of a wall must stop walking straight at their spot, or they press on the wall for ever.
        const sightLine = lineCells(grid, { x: nx, y: ny }, cellCentre(grid, crowd.spot[i]))
        crowd.seesSpot[i] = sightLine.every((c) => field[c] !== Infinity) ? 1 : 0
      } else if (inside > 0) {
        const way = crowd.inside!.to[inside - 1]
        crowd.seesSpot[i] = lineCells(grid, { x: nx, y: ny }, cellCentre(grid, crowd.spot[i])).every((c) => way[c] !== Infinity) ? 1 : 0
      }
    }
  }
}

/** Counts one more or one fewer person in cell `c`. */
function changeCount(crowd: Crowd, w: number, h: number, c: number, by: 1 | -1): void {
  crowd.inCell[c] += by
  const col = c % w
  const row = (c - col) / w
  const left = col > 0 ? col - 1 : 0
  const right = col < w - 1 ? col + 1 : col
  for (let r = row > 0 ? row - 1 : 0; r <= row + 1 && r < h; r++) {
    for (let k = r * w + left; k <= r * w + right; k++) crowd.changes[k]++
  }
}

/** The 3 x 3 cells around cell `c`. */
function cellsAround(w: number, h: number, c: number): number[] {
  const col = c % w
  const row = (c - col) / w
  const cells: number[] = []
  for (let r = Math.max(0, row - 1); r <= Math.min(h - 1, row + 1); r++) {
    for (let k = Math.max(0, col - 1); k <= Math.min(w - 1, col + 1); k++) cells.push(r * w + k)
  }
  return cells
}

interface Slope {
  x: Float64Array
  y: Float64Array
}

const slopesKnown = new WeakMap<Float32Array, Slope>()

/** Which way is downhill on a distance field, by cell. Worked out once per field. */
function slopeOf(field: Float32Array, w: number, h: number): Slope {
  let slope = slopesKnown.get(field)
  if (!slope) {
    slope = { x: new Float64Array(w * h), y: new Float64Array(w * h) }
    for (let row = 0; row < h; row++) {
      for (let col = 0; col < w; col++) {
        const c = row * w + col
        const distance = field[c]
        if (distance === Infinity) continue // nobody walks from here
        slope.x[c] = drop(field, w, h, distance, col + 1, row) - drop(field, w, h, distance, col - 1, row)
        slope.y[c] = drop(field, w, h, distance, col, row + 1) - drop(field, w, h, distance, col, row - 1)
      }
    }
    slopesKnown.set(field, slope)
  }
  return slope
}

/** How far the distance field falls from `distance` at (c, r), or 0 off the grid. */
function drop(field: Float32Array, w: number, h: number, distance: number, c: number, r: number): number {
  return c < 0 || r < 0 || c >= w || r >= h ? 0 : Math.max(0, distance - field[r * w + c])
}

/** Dwelling people stay on the target; everyone else may step on any cell that leads somewhere. */
function mayEnter(field: Float32Array, dwelling: boolean, to: number): boolean {
  return to >= 0 && (dwelling ? field[to] === 0 : field[to] !== Infinity)
}

/** Let in everyone whose arrival time has come, while there is room at the spawn points,
 * then everyone who has got out of a car. */
function arrive(crowd: Crowd, grid: Grid, field: Float32Array): void {
  const limit = cellLimit(grid)
  const tryPlace = (area: number[]): boolean => {
    for (let tries = 0; tries < 8; tries++) {
      const c = pick(area, crowd.rng)
      if (crowd.inCell[c] >= limit || field[c] === Infinity) continue
      addPerson(crowd, grid, c, WALKING_IN)
      return true
    }
    return false
  }
  while (crowd.nextArrival < crowd.arrivals.length && crowd.arrivals[crowd.nextArrival] <= crowd.tSec) {
    const parts = crowd.spawnParts
    const areas = crowd.spawnAreas.filter((area, k) => field[area[0]] !== Infinity && (!parts || parts[k] > 0))
    if (areas.length === 0) {
      crowd.nextArrival++
      crowd.waiting--
      crowd.stuck++
      continue
    }
    const from = parts ? pickByPart(areas, areas.map((area) => parts[crowd.spawnAreas.indexOf(area)]), crowd.rng) : pick(areas, crowd.rng)
    if (!tryPlace(from)) break // no room yet, so they wait outside the map
    crowd.nextArrival++
  }
  if (crowd.kerb.length === 0) return
  for (const group of crowd.kerb) while (group.people > 0 && tryPlace(group.area)) group.people--
  crowd.kerb = crowd.kerb.filter((group) => group.people > 0)
}

/** People step out of a car at `at`, which may be outside the walk area (a parking
 * lot usually is). They appear on the nearest open ground that leads to the target,
 * as soon as there is room. `field` is the target distance field from crowdFields.
 * Callers count them in `crowd.waiting` themselves. */
export function unloadPeople(crowd: Crowd, grid: Grid, field: Float32Array, at: Vec2, people: number): void {
  if (people <= 0) return
  const key = `${at.x},${at.y}`
  let area = crowd.kerbAreas.get(key)
  if (!area) {
    area = unloadArea(grid, field, at)
    crowd.kerbAreas.set(key, area)
  }
  if (area.length === 0) {
    crowd.stuck += people
    crowd.waiting -= people
    return
  }
  const group = crowd.kerb.find((g) => g.area === area)
  if (group) group.people += people
  else crowd.kerb.push({ area, people })
}

/** The open cells around the one nearest `at` from which people can reach the target. */
function unloadArea(grid: Grid, field: Float32Array, at: Vec2): number[] {
  let nearest = -1
  let nearestSq = Infinity
  for (let c = 0; c < field.length; c++) {
    if (field[c] === Infinity) continue
    const centre = cellCentre(grid, c)
    const distanceSq = (centre.x - at.x) ** 2 + (centre.y - at.y) ** 2
    if (distanceSq < nearestSq) {
      nearestSq = distanceSq
      nearest = c
    }
  }
  return nearest < 0 ? [] : spawnArea(grid, nearest).filter((c) => field[c] !== Infinity)
}

/** Put one person in cell `c`. Does not check that there is room. */
export function addPerson(crowd: Crowd, grid: Grid, c: number, state: number): void {
  if (crowd.count === crowd.x.length) grow(crowd)
  const i = crowd.count++
  crowd.offX[i] = (crowd.rng() - 0.5) * 0.8
  crowd.offY[i] = (crowd.rng() - 0.5) * 0.8
  const turn = crowd.offX[i] * FAN_OUT
  crowd.turnCos[i] = Math.cos(turn)
  crowd.turnSin[i] = Math.sin(turn)
  const centre = cellCentre(grid, c)
  crowd.x[i] = centre.x + crowd.offX[i] * grid.cell
  crowd.y[i] = centre.y + crowd.offY[i] * grid.cell
  crowd.cell[i] = c
  crowd.state[i] = state
  crowd.goal[i] = state === LEAVING ? GOAL_EXIT : GOAL_TARGET
  crowd.spot[i] = crowd.targetCells.length > 0 ? pick(crowd.targetCells, crowd.rng) : c
  crowd.seesSpot[i] = 0
  crowd.leaveAt[i] = 0
  crowd.waitTo[i] = NOT_WAITING
  changeCount(crowd, grid.w, grid.h, c, 1)
}

/** Every array that holds one value per person. */
const PER_PERSON = ['x', 'y', 'goal', 'state', 'cell', 'offX', 'offY', 'spot', 'seesSpot', 'leaveAt', 'turnCos', 'turnSin', 'waitTo', 'waitSince'] as const

function remove(crowd: Crowd, grid: Grid, i: number): void {
  changeCount(crowd, grid.w, grid.h, crowd.cell[i], -1)
  const last = --crowd.count
  for (const key of PER_PERSON) crowd[key][i] = crowd[key][last]
}

function grow(crowd: Crowd): void {
  const size = Math.max(64, crowd.x.length * 2)
  const copy = <T extends Float32Array | Float64Array | Uint8Array | Int32Array | Uint32Array>(from: T, to: T): T => {
    to.set(from)
    return to
  }
  for (const key of ['goal', 'state', 'seesSpot'] as const) crowd[key] = copy(crowd[key], new Uint8Array(size))
  for (const key of ['cell', 'spot', 'waitTo'] as const) crowd[key] = copy(crowd[key], new Int32Array(size))
  crowd.waitSince = copy(crowd.waitSince, new Uint32Array(size))
  for (const key of ['turnCos', 'turnSin'] as const) crowd[key] = copy(crowd[key], new Float64Array(size))
  for (const key of ['x', 'y', 'offX', 'offY', 'leaveAt'] as const) {
    crowd[key] = copy(crowd[key], new Float32Array(size))
  }
}

/** Arrival times in seconds, sorted. A rush puts 60% of people in the middle fifth of the window. */
export function arrivalTimes(scenario: Scenario, n: number, onFoot = false): Float64Array {
  const start = scenario.arrivalStartMin * 60
  const batch = onFoot ? scenario.releaseBatch : undefined
  if (batch && batch.size > 0 && batch.everyMin > 0) {
    // A holding area (A23): people wait in a pen and are let in `size` at a time.
    return Float64Array.from({ length: n }, (_, i) => start + Math.floor(i / batch.size) * batch.everyMin * 60)
  }
  const window = Math.max(0, scenario.arrivalEndMin * 60 - start)
  const times = new Float64Array(n)
  const rushed = scenario.mode === 'rush' ? Math.round(n * 0.6) : 0
  for (let i = 0; i < rushed; i++) times[i] = start + window * (0.4 + (0.2 * (i + 0.5)) / rushed)
  const others = n - rushed
  for (let i = 0; i < others; i++) {
    let share = (i + 0.5) / others
    // In a rush the others arrive evenly across the four fifths either side.
    if (rushed > 0) share = share < 0.5 ? share * 0.8 : 0.2 + share * 0.8
    times[rushed + i] = start + window * share
  }
  return times.sort()
}

/** The spawn cell, then the open cells around it. */
function spawnArea(grid: Grid, spawn: number): number[] {
  const reach = Math.floor(SPAWN_SPREAD_M / grid.cell)
  const col = spawn % grid.w
  const row = (spawn - col) / grid.w
  const cells = [spawn]
  for (let r = Math.max(0, row - reach); r <= Math.min(grid.h - 1, row + reach); r++) {
    for (let c = Math.max(0, col - reach); c <= Math.min(grid.w - 1, col + reach); c++) {
      const n = r * grid.w + c
      if (n !== spawn && !grid.blocked[n] && Math.hypot(r - row, c - col) <= reach) cells.push(n)
    }
  }
  return cells
}

/** Where n people stand at the start of an exit-all run: on the target, spilling out around it when it is full. */
function startingCells(grid: Grid, exitField: Float32Array, n: number): number[] {
  const perCell = Math.max(1, Math.floor(START_PER_M2 * grid.cell * grid.cell))
  const cells = grid.targetCells.filter((c) => exitField[c] !== Infinity)
  const seen = new Set(cells)
  for (let k = 0; k < cells.length && cells.length * perCell < n; k++) {
    const col = cells[k] % grid.w
    const around = [
      col > 0 ? cells[k] - 1 : -1,
      col < grid.w - 1 ? cells[k] + 1 : -1,
      cells[k] - grid.w,
      cells[k] + grid.w,
    ]
    for (const c of around) {
      if (c < 0 || c >= exitField.length || seen.has(c) || exitField[c] === Infinity || exitField[c] === 0) continue
      seen.add(c)
      cells.push(c)
    }
  }
  // Round and round the cells, so people spread evenly.
  const limit = cellLimit(grid)
  const people = Math.min(n, cells.length * limit)
  return Array.from({ length: people }, (_, i) => cells[i % cells.length])
}

/** Walkable m² in the 3 x 3 cells around each cell. */
function openAreas(grid: Grid): Float32Array {
  const open = Uint16Array.from(grid.blocked, (b) => (b ? 0 : 1))
  const areas = new Float32Array(open.length)
  for (let row = 0; row < grid.h; row++) {
    for (let col = 0; col < grid.w; col++) {
      const cells = around(open, grid.w, grid.h, col, row)
      areas[row * grid.w + col] = Math.max(1, cells) * grid.cell * grid.cell
    }
  }
  return areas
}

/** Sum of the 3 x 3 cells around (col, row). */
export function around(values: Uint16Array, w: number, h: number, col: number, row: number): number {
  let sum = 0
  const left = col > 0 ? col - 1 : 0
  const right = col < w - 1 ? col + 1 : col
  for (let r = row > 0 ? row - 1 : 0; r <= row + 1 && r < h; r++) {
    for (let c = left; c <= right; c++) sum += values[r * w + c]
  }
  return sum
}

function cellOf(grid: Grid, x: number, y: number): number {
  const col = Math.floor((x - grid.origin.x) / grid.cell)
  const row = Math.floor((y - grid.origin.y) / grid.cell)
  return col >= 0 && row >= 0 && col < grid.w && row < grid.h ? row * grid.w + col : -1
}

function pick<T>(from: T[], rng: () => number): T {
  return from[Math.floor(rng() * from.length)]
}

/** One of `from`, each as likely as its part of the whole. */
function pickByPart<T>(from: T[], parts: number[], rng: () => number): T {
  let left = rng() * parts.reduce((sum, p) => sum + p, 0)
  for (let k = 0; k < from.length; k++) {
    left -= parts[k]
    if (left < 0) return from[k]
  }
  return from[from.length - 1]
}
