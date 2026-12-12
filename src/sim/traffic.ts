import type { Layout, LayoutElement, LotReport, RoadNetwork, RoadSegment, Scenario, Vec2 } from '../shared/types'
import { arrivalTimes } from './crowd'
import type { CarsState } from './metrics'

// Cars and two-wheelers on the roads. Each drives in from the edge of the map
// to a drop-off or a parking lot. A road holds only so many cars, so when one
// fills up the cars behind wait on the road before it, and the queue grows back.

export const FREE_SPEED = 25 / 3.6 // m/s
export const SLOW_SPEED = 5 / 3.6 // m/s on a road over 80% full
export const SLOW_LOAD = 0.8
export const CAR_SPACE_M = 7 // road one car takes up, bumper to bumper
const TWO_WHEELER_UNITS = 0.3 // of a car's space
export const TWO_WHEELER_PEOPLE = 2
const DROPOFF_SEC = 30
/** Default share of cars that drop people off and leave; the rest, and all two-wheelers, park.
 * A scenario can set its own (`Scenario.dropoffShare`, task A21). */
export const DEFAULT_DROPOFF_SHARE = 0.6
const QUEUE_SPEED = 1.05 * SLOW_SPEED // a car slower than this is queueing
const SHORT_CARS = 3 // a road too short for this many cars can look full with one on it
const STEP_SEC = 0.5 // longer steps are split, so cars don't overshoot short roads
const KEEP_LEFT_M = 2 // how far left of the middle of the road cars are drawn

/** Heading out of the map, rather than to a stop. */
const LEAVING = -1
/** The link of a vehicle that is not on one. */
const OFF_ROAD = -1

/** One direction of a road. A two-way road has two, with half the lanes each. */
interface Link {
  segment: RoadSegment
  from: number
  to: number
  points: Vec2[]
  length: number
  lanes: number
  /** Cars that fit. */
  capacity: number
  /** Cars on it, counting a two-wheeler as 0.3. */
  used: number
  /** Furthest along first. */
  cars: Vehicle[]
  /** Cars waiting off the map to get on. */
  outside: Vehicle[]
}

interface Vehicle {
  units: number
  people: number
  /** Index into `stops`, or LEAVING. */
  stop: number
  /** Index into `links`, or OFF_ROAD. */
  link: number
  /** Metres along the link. */
  pos: number
  /** Where on this link its stop is, or Infinity. */
  stopAt: number
  /** Unloading until then. */
  holdUntil: number
  queueing: boolean
  /** The step it last moved in, so that nothing moves twice in one step. */
  movedIn: number
  /** Wanted a lot but found every lot full; counted once. */
  overflowed: boolean
  /** An ordinary car passing through, not going to the event (A25). */
  through: boolean
  /** Through cars only: the edge node it is heading for, else -1. */
  exitNode: number
}

interface Stop {
  kind: 'dropoff' | 'parking'
  /** Where the people get out. */
  at: Vec2
  /** Link -> metres along it. */
  places: Map<number, number>
  /** Driving distance from each node. */
  distance: Float64Array
  /** Parking spaces left. */
  free: number
  /** Id of the layout's parking element. Parking only. */
  lotId?: string
  /** Spaces taken so far, counting a two-wheeler as 0.3 (the way `free` falls). */
  parked: number
  /** Seconds into the run when no vehicle could fit any more. */
  fullAtSec?: number
}

export interface Unload {
  at: Vec2
  people: number
}

/** A through car goes from one edge node to another (A25). */
interface Arrival {
  tSec: number
  isTwoWheeler: boolean
  through?: { from: number; to: number }
}

export interface Traffic {
  tSec: number
  /** Cars and two-wheelers that have set off so far. */
  started: number
  /** Cars dropped because no road leads from the edge to a stop. */
  stranded: number
  /** People who were in those cars. */
  strandedPeople: number
  /** Vehicles that wanted a lot but found every lot full (A15). */
  overflowCars: number
  /** People still to get out: in cars on the road, or in cars yet to set off. */
  peopleIn: number

  // Internal.
  step: number
  links: Link[]
  linksFrom: number[][] // by node
  stops: Stop[]
  entries: number[] // edge nodes
  exitDistance: Float64Array // by node, to the nearest edge
  arrivals: Arrival[] // sorted
  /** Driving distance from each node to one edge node, for through traffic. */
  edgeDistance: Map<number, Float64Array>
  /** Through cars that have set off, and their summed delay (A25). */
  throughStarted: number
  throughDelaySec: number
  nextArrival: number
  delaySec: number
  peoplePerCar: number
  /** Share of cars that drop people off and leave (Scenario.dropoffShare, default 0.6). */
  dropoffShare: number
  peoplePerTwoWheeler: number
  rng: () => number
}

export function createTraffic(roads: RoadNetwork, layout: Layout, scenario: Scenario, rng: () => number): Traffic {
  const nodeIndex = new Map(roads.nodes.map((n, i) => [n.id, i]))
  const links: Link[] = []
  for (const segment of roads.segments) {
    const from = nodeIndex.get(segment.from)
    const to = nodeIndex.get(segment.to)
    if (from === undefined || to === undefined) continue
    links.push(makeLink(segment, from, to, segment.points))
    if (!segment.oneway) links.push(makeLink(segment, to, from, segment.points.toReversed()))
  }
  const linksFrom: number[][] = roads.nodes.map(() => [])
  links.forEach((link, i) => linksFrom[link.from].push(i))
  const edges = roads.nodes.flatMap((n, i) => (n.edge ? [i] : []))

  // Cars in an exit-all run come to pick people up, so nobody gets out.
  const edgeDistance = new Map(edges.map((node) => [node, distances(links, roads.nodes.length, [[node, 0]])]))
  const picksUp = scenario.mode === 'exit-all'
  const arrivalsOf = (n: number, isTwoWheeler: boolean) =>
    Array.from(arrivalTimes(scenario, Math.max(0, Math.floor(n))), (tSec) => ({ tSec, isTwoWheeler }))
  const traffic: Traffic = {
    tSec: 0,
    started: 0,
    stranded: 0,
    strandedPeople: 0,
    overflowCars: 0,
    peopleIn: 0,
    step: 0,
    links,
    linksFrom,
    stops: [],
    entries: edges,
    exitDistance: distances(links, roads.nodes.length, edges.map((node) => [node, 0])),
    arrivals: [...arrivalsOf(scenario.cars, false), ...arrivalsOf(scenario.twoWheelers, true)].sort((a, b) => a.tSec - b.tSec),
    edgeDistance,
    throughStarted: 0,
    throughDelaySec: 0,
    nextArrival: 0,
    delaySec: 0,
    peoplePerCar: picksUp ? 0 : scenario.peoplePerCar,
    dropoffShare: Math.min(1, Math.max(0, scenario.dropoffShare ?? DEFAULT_DROPOFF_SHARE)),
    peoplePerTwoWheeler: picksUp ? 0 : TWO_WHEELER_PEOPLE,
    rng,
  }
  traffic.peopleIn = traffic.arrivals.reduce((sum, a) => sum + (a.isTwoWheeler ? traffic.peoplePerTwoWheeler : traffic.peoplePerCar), 0)
  traffic.arrivals = throughArrivals(roads, scenario, edges, edgeDistance, rng, traffic.arrivals)
  const drivable = reachableLinks(traffic)
  traffic.stops = stopsOf(layout).map((stop) => {
    const places = placesOn(links, drivable, stop.at, stop.roadId)
    const seeds = Array.from(places, ([link, pos]): [number, number] => [links[link].from, pos])
    return { ...stop, places, distance: distances(links, roads.nodes.length, seeds) }
  })
  return traffic
}

/** Move everyone on by dtSec. Cars neither enter nor move on `blockedSegments`.
 * Returns the people who got out. */
export function stepTraffic(traffic: Traffic, dtSec: number, blockedSegments: Set<string>): { unloads: Unload[] } {
  const unloads: Unload[] = []
  const substeps = Math.max(1, Math.ceil(dtSec / STEP_SEC))
  for (let k = 0; k < substeps; k++) substep(traffic, dtSec / substeps, blockedSegments, unloads)
  return { unloads }
}

function substep(traffic: Traffic, dtSec: number, blockedSegments: Set<string>, unloads: Unload[]): void {
  const { links } = traffic
  traffic.tSec += dtSec
  traffic.step++
  while (traffic.nextArrival < traffic.arrivals.length && traffic.arrivals[traffic.nextArrival].tSec <= traffic.tSec) {
    setOff(traffic, traffic.arrivals[traffic.nextArrival++])
  }
  links.forEach((link, i) => {
    while (link.outside.length > 0 && hasRoom(link, link.outside[0].units) && !blockedSegments.has(link.segment.id)) {
      enter(traffic, link.outside.shift()!, i, 0)
    }
    const waitingThrough = link.outside.reduce((n, v) => n + Number(v.through), 0)
    traffic.delaySec += (link.outside.length - waitingThrough) * dtSec
    traffic.throughDelaySec += waitingThrough * dtSec
  })
  // Start from a different link each step, so where roads merge they take turns.
  for (let k = 0; k < links.length; k++) {
    const i = (k + traffic.step) % links.length
    if (links[i].cars.length > 0) moveAlong(traffic, i, dtSec, blockedSegments, unloads)
  }
}

/** How full each parking lot got, in layout order, and when it filled up (A15). */
export function lotReports(traffic: Traffic): LotReport[] {
  return traffic.stops.flatMap((stop) =>
    stop.kind === 'parking' && stop.lotId !== undefined
      ? [{ lotId: stop.lotId, carsParked: Math.round(stop.parked), ...(stop.fullAtSec !== undefined && { fullAtSec: stop.fullAtSec }) }]
      : [],
  )
}

/** True once every car has set off and left the road. */
export function trafficIdle(traffic: Traffic): boolean {
  return traffic.nextArrival >= traffic.arrivals.length && traffic.links.every((link) => link.cars.length === 0 && link.outside.length === 0)
}

/** Jam length and delay, for MetricsTracker.observe. */
export function carsState(traffic: Traffic): CarsState {
  return {
    jamLengthM: longestJam(traffic),
    avgDelayMin: traffic.started > 0 ? traffic.delaySec / traffic.started / 60 : 0,
    ...(traffic.throughStarted > 0 && { throughDelayMin: traffic.throughDelaySec / traffic.throughStarted / 60 }),
  }
}

/** How full each road is, 0 to 1, in its busier direction. */
export function roadLoad(traffic: Traffic): Record<string, number> {
  const load: Record<string, number> = {}
  for (const link of traffic.links) {
    const { segment, used, capacity, cars } = link
    const isFlowing = isShort(link) && !cars.some((v) => v.queueing)
    load[segment.id] = Math.max(load[segment.id] ?? 0, used / (isFlowing ? SHORT_CARS : capacity))
  }
  return load
}

/** Flat [x0, y0, x1, y1, ...] of every vehicle on the road. */
export function carPositions(traffic: Traffic): Float32Array {
  const xy: number[] = []
  for (const link of traffic.links) {
    for (const { pos } of link.cars) {
      const { p, dx, dy } = pointAlong(link, pos)
      xy.push(p.x - dy * KEEP_LEFT_M, p.y + dx * KEEP_LEFT_M)
    }
  }
  return Float32Array.from(xy)
}

// ---------------------------------------------------------------- driving

function setOff(traffic: Traffic, arrival: Arrival): void {
  const { isTwoWheeler } = arrival
  if (arrival.through) return setOffThrough(traffic, arrival.through.from, arrival.through.to)
  const { stops, rng } = traffic
  const units = isTwoWheeler ? TWO_WHEELER_UNITS : 1
  const wantsDropoff = !isTwoWheeler && rng() < traffic.dropoffShare
  const entries = traffic.entries.filter((node) => stops.some((s) => s.distance[node] < Infinity))
  if (entries.length === 0) {
    const people = isTwoWheeler ? traffic.peoplePerTwoWheeler : traffic.peoplePerCar
    traffic.stranded++
    traffic.strandedPeople += people
    traffic.peopleIn -= people
    return
  }
  const entry = entries[Math.floor(rng() * entries.length)]
  const open = stops.map((_, i) => i).filter((i) => stops[i].distance[entry] < Infinity)
  const dropoffs = open.filter((i) => stops[i].kind === 'dropoff')
  const lots = open.filter((i) => stops[i].kind === 'parking')
  const nearestLot = nearest(lots.filter((i) => stops[i].free >= units), (i) => stops[i].distance[entry])
  const dropoff = dropoffs.length > 0 ? dropoffs[Math.floor(rng() * dropoffs.length)] : -1
  let stop = wantsDropoff ? dropoff : nearestLot
  // It wanted a lot, but every lot it can reach is full.
  const noRoom = !wantsDropoff && nearestLot < 0 && lots.length > 0
  if (stop < 0) stop = dropoff >= 0 ? dropoff : nearestLot >= 0 ? nearestLot : lots[0]
  if (noRoom) traffic.overflowCars++

  const vehicle: Vehicle = {
    units,
    people: isTwoWheeler ? traffic.peoplePerTwoWheeler : traffic.peoplePerCar,
    stop,
    link: OFF_ROAD,
    pos: 0,
    stopAt: Infinity,
    holdUntil: -1,
    queueing: false,
    movedIn: -1,
    overflowed: noRoom,
    through: false,
    exitNode: -1,
  }
  traffic.started++
  traffic.links[nextLink(traffic, vehicle, entry)].outside.push(vehicle)
}

function moveAlong(traffic: Traffic, index: number, dt: number, blocked: Set<string>, unloads: Unload[]): void {
  const link = traffic.links[index]
  const isBlocked = blocked.has(link.segment.id)
  const isCrowded = !isShort(link) && link.used / link.capacity > SLOW_LOAD
  const speed = isBlocked ? 0 : isCrowded ? SLOW_SPEED : FREE_SPEED
  const wholeLanes = Math.max(1, Math.floor(link.lanes))
  sortByPos(link.cars) // cars can pass one that is unloading
  let limit = link.length
  let unloading = 0

  for (const v of link.cars.slice()) {
    const gap = (CAR_SPACE_M * v.units) / link.lanes
    if (v.movedIn === traffic.step) {
      limit = Math.min(limit, v.pos - gap)
      continue
    }
    v.movedIn = traffic.step
    if (v.holdUntil > traffic.tSec) {
      if (++unloading >= wholeLanes) limit = Math.min(limit, v.pos - gap)
      continue
    }
    const to = Math.max(v.pos, Math.min(v.pos + speed * dt, limit, v.stopAt))
    const moved = to - v.pos
    v.pos = to
    let driven = moved
    if (v.pos >= v.stopAt) {
      reachStop(traffic, v, unloads)
      if (v.holdUntil > traffic.tSec && ++unloading < wholeLanes) continue // others can pass
    } else if (v.pos >= link.length && !isBlocked) {
      leaveLink(traffic, v, speed * dt - moved, blocked)
      if (v.link >= 0 && v.link !== index) driven += v.pos
    }
    v.queueing = driven < QUEUE_SPEED * dt
    if (v.through) traffic.throughDelaySec += dt - driven / FREE_SPEED
    else traffic.delaySec += dt - driven / FREE_SPEED
    if (v.link === index) limit = Math.min(limit, v.pos - gap)
  }
}

/** Furthest along first. They nearly always are already, which is much quicker to check than to sort. */
function sortByPos(cars: Vehicle[]): void {
  for (let i = 1; i < cars.length; i++) {
    if (cars[i].pos > cars[i - 1].pos) {
      cars.sort((a, b) => b.pos - a.pos)
      return
    }
  }
}

function reachStop(traffic: Traffic, v: Vehicle, unloads: Unload[]): void {
  const { stops } = traffic
  const stop = stops[v.stop]
  const link = traffic.links[v.link]
  const getOut = () => {
    if (v.people > 0) unloads.push({ at: { ...stop.at }, people: v.people })
    traffic.peopleIn -= v.people
    v.people = 0
  }
  if (stop.kind === 'parking') {
    if (stop.free >= v.units) {
      stop.free -= v.units
      stop.parked += v.units
      // Full once not even a two-wheeler fits.
      if (stop.fullAtSec === undefined && stop.free < TWO_WHEELER_UNITS - 1e-9) stop.fullAtSec = traffic.tSec
      getOut()
      removeFrom(link, v)
      return
    }
    // Full: on to the next lot with space, or else a drop-off.
    const others = stops.map((_, i) => i).filter((i) => i !== v.stop && driveTo(traffic, v, i) < Infinity)
    const lots = others.filter((i) => stops[i].kind === 'parking' && stops[i].free >= v.units)
    const choices = lots.length > 0 ? lots : others.filter((i) => stops[i].kind === 'dropoff')
    if (lots.length === 0 && !v.overflowed) {
      v.overflowed = true
      traffic.overflowCars++
    }
    if (choices.length > 0) {
      v.stop = nearest(choices, (i) => driveTo(traffic, v, i))
      aim(traffic, v)
      return
    }
  }
  getOut()
  v.stop = LEAVING
  v.stopAt = Infinity
  v.holdUntil = traffic.tSec + DROPOFF_SEC
}

/** At the end of a link: onto the next one if it has room, or off the map. */
function leaveLink(traffic: Traffic, v: Vehicle, leftover: number, blocked: Set<string>): void {
  const link = traffic.links[v.link]
  const isOut = v.stop === LEAVING && (v.exitNode >= 0 ? link.to === v.exitNode : traffic.exitDistance[link.to] === 0)
  const next = isOut ? -1 : nextLink(traffic, v, link.to)
  if (next < 0) {
    removeFrom(link, v)
    return
  }
  const ahead = traffic.links[next]
  if (blocked.has(ahead.segment.id) || !hasRoom(ahead, v.units)) return
  removeFrom(link, v)
  enter(traffic, v, next, leftover)
}

function enter(traffic: Traffic, v: Vehicle, index: number, pos: number): void {
  const link = traffic.links[index]
  const last = link.cars.at(-1)
  const room = last ? last.pos - (CAR_SPACE_M * last.units) / link.lanes : link.length
  v.link = index
  v.pos = Math.max(0, Math.min(pos, room))
  aim(traffic, v)
  v.pos = Math.min(v.pos, v.stopAt)
  v.movedIn = traffic.step
  link.cars.push(v)
  link.used += v.units
}

function removeFrom(link: Link, v: Vehicle): void {
  link.cars.splice(link.cars.indexOf(v), 1)
  v.link = OFF_ROAD
  link.used = link.cars.length === 0 ? 0 : link.used - v.units
}

function isShort(link: Link): boolean {
  return link.capacity < SHORT_CARS
}

/** The tail of the queue must have moved up, and the road must not be full. */
function hasRoom(link: Link, units: number): boolean {
  const last = link.cars.at(-1)
  if (!last) return true
  return link.used + units <= link.capacity && last.pos >= (CAR_SPACE_M * last.units) / link.lanes
}

// ---------------------------------------------------------------- routes

/** Sets where on its current link the vehicle should stop. */
function aim(traffic: Traffic, v: Vehicle): void {
  v.stopAt = Infinity
  if (v.stop === LEAVING) return
  const link = traffic.links[v.link]
  const { places, distance } = traffic.stops[v.stop]
  const place = places.get(v.link)
  if (place !== undefined && place >= v.pos && place <= link.length + distance[link.to]) v.stopAt = place
}

/** The link to take at a node, or -1 when there is no way on. */
function nextLink(traffic: Traffic, v: Vehicle, node: number): number {
  return nearest(traffic.linksFrom[node], (i) => {
    const link = traffic.links[i]
    if (v.stop === LEAVING) return link.length + (v.exitNode >= 0 ? traffic.edgeDistance.get(v.exitNode)![link.to] : traffic.exitDistance[link.to])
    const { places, distance } = traffic.stops[v.stop]
    return Math.min(places.get(i) ?? Infinity, link.length + distance[link.to])
  })
}

/** Metres from where the vehicle is to a stop. */
function driveTo(traffic: Traffic, v: Vehicle, stop: number): number {
  const link = traffic.links[v.link]
  const { places, distance } = traffic.stops[stop]
  const place = places.get(v.link)
  const direct = place !== undefined && place >= v.pos ? place : Infinity
  return Math.min(direct, link.length + distance[link.to]) - v.pos
}

/** The option with the lowest finite cost, or -1. */
function nearest(options: number[], cost: (option: number) => number): number {
  let best = -1
  let lowest = Infinity
  for (const option of options) {
    const c = cost(option)
    if (c < lowest) {
      lowest = c
      best = option
    }
  }
  return best
}

/** Driving distance from every node to the nearest of `seeds` ([node, extra metres]). */
function distances(links: Link[], nodeCount: number, seeds: [number, number][]): Float64Array {
  const distance = new Float64Array(nodeCount).fill(Infinity)
  const linksInto: Link[][] = Array.from({ length: nodeCount }, () => [])
  for (const link of links) linksInto[link.to].push(link)
  const queue: number[] = []
  for (const [node, extra] of seeds) {
    if (extra >= distance[node]) continue
    distance[node] = extra
    queue.push(node)
  }
  for (let q = 0; q < queue.length; q++) {
    const node = queue[q]
    for (const link of linksInto[node]) {
      const d = distance[node] + link.length
      if (d >= distance[link.from]) continue
      distance[link.from] = d
      queue.push(link.from)
    }
  }
  return distance
}

// ---------------------------------------------------------------- setup

function makeLink(segment: RoadSegment, from: number, to: number, points: Vec2[]): Link {
  let length = 0
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  const lanes = Math.max(1, segment.lanes) / (segment.oneway ? 1 : 2)
  return { segment, from, to, points, length, lanes, capacity: Math.max(1, (length / CAR_SPACE_M) * lanes), used: 0, cars: [], outside: [] }
}

type StopPlan = Omit<Stop, 'places' | 'distance'> & { roadId?: string }

/** The layout's drop-offs and parking lots. With neither, cars stop at the first gate. */
function stopsOf(layout: Layout): StopPlan[] {
  const elements = (kind: LayoutElement['kind']) => layout.elements.filter((e) => e.kind === kind && e.points.length > 0)
  const stops: StopPlan[] = [
    ...elements('dropoff').map((e): StopPlan => ({ kind: 'dropoff', at: e.points[0], roadId: e.roadId, free: 0, parked: 0 })),
    ...elements('parking').map((e): StopPlan => ({ kind: 'parking', at: middle(e.points), free: e.capacity ?? 0, parked: 0, lotId: e.id })),
  ]
  if (stops.length > 0) return stops
  const { min, max } = layout.walkArea
  return [{ kind: 'dropoff', at: middle(elements('gate')[0]?.points ?? [min, max]), free: 0, parked: 0 }]
}

/** The links a car coming from an edge can get to. */
function reachableLinks(traffic: Traffic): Set<number> {
  const found = new Set<number>()
  const seen = new Set(traffic.entries)
  for (const node of seen) {
    for (const i of traffic.linksFrom[node]) {
      found.add(i)
      seen.add(traffic.links[i].to)
    }
  }
  return found
}

/** The nearest point to `p` on a road cars can reach, in each direction. `roadId` wins if it is one of them. */
function placesOn(links: Link[], drivable: Set<number>, p: Vec2, roadId?: string): Map<number, number> {
  const options = [...drivable].map((i) => ({ i, ...project(links[i], p) }))
  const named = options.filter(({ i }) => links[i].segment.id === roadId)
  const pool = named.length > 0 ? named : options
  let best: (typeof options)[number] | undefined
  for (const option of pool) if (!best || option.away < best.away) best = option
  if (!best) return new Map()
  const { id } = links[best.i].segment
  return new Map(pool.filter(({ i }) => links[i].segment.id === id).map(({ i, pos }) => [i, pos]))
}

/** Where along the link is nearest to `p`, and how far away that is. */
function project(link: Link, p: Vec2): { pos: number; away: number } {
  let best = { pos: 0, away: Infinity }
  let start = 0
  for (let i = 1; i < link.points.length; i++) {
    const a = link.points[i - 1]
    const b = link.points[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const length = Math.hypot(dx, dy)
    const share = length === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (length * length)))
    const away = Math.hypot(p.x - a.x - dx * share, p.y - a.y - dy * share)
    if (away < best.away) best = { pos: start + length * share, away }
    start += length
  }
  return best
}

/** The point `pos` metres along, and the direction of travel there. */
function pointAlong(link: Link, pos: number): { p: Vec2; dx: number; dy: number } {
  let left = pos
  let at = { p: link.points[0], dx: 0, dy: 0 }
  for (let i = 1; i < link.points.length; i++) {
    const a = link.points[i - 1]
    const b = link.points[i]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (length === 0) continue
    const dx = (b.x - a.x) / length
    const dy = (b.y - a.y) / length
    const along = Math.min(left, length)
    at = { p: { x: a.x + dx * along, y: a.y + dy * along }, dx, dy }
    if (left <= length) return at
    left -= length
  }
  return at
}

function middle(points: Vec2[]): Vec2 {
  const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length
  return { x: mean(points.map((p) => p.x)), y: mean(points.map((p) => p.y)) }
}

// ---------------------------------------------------------------- jams

/** Longest queue in metres. A queue that reaches the start of its road goes on into the road behind. */
function longestJam(traffic: Traffic): number {
  const { links } = traffic
  const linksInto = new Map<number, number[]>()
  links.forEach((link, i) => linksInto.set(link.to, [...(linksInto.get(link.to) ?? []), i]))
  const onPath = new Set<number>()
  const known = new Map<number, number>()

  const jamFrom = (i: number): number => {
    const link = links[i]
    const stopped = link.cars.filter((v) => v.queueing)
    if (stopped.length === 0) return 0
    const reachesStart = !hasRoom(link, 1) && link.cars.at(-1)!.queueing
    if (!reachesStart) return stopped.reduce((sum, v) => sum + (CAR_SPACE_M * v.units) / link.lanes, 0)
    const found = known.get(i)
    if (found !== undefined) return found
    onPath.add(i)
    let behind = 0
    for (const j of linksInto.get(link.from) ?? []) {
      const isUTurn = links[j].segment === link.segment
      if (!isUTurn && !onPath.has(j)) behind = Math.max(behind, jamFrom(j))
    }
    onPath.delete(i)
    const jam = Math.max(...stopped.map((v) => v.pos)) + behind
    known.set(i, jam)
    return jam
  }
  return links.reduce((longest, _, i) => Math.max(longest, jamFrom(i)), 0)
}

// ---------------------------------------------------------------- through traffic (A25)

/** How likely a car is to use an edge node, by the biggest road that meets it. */
const KIND_WEIGHT: Record<RoadSegment['kind'], number> = { primary: 8, secondary: 4, tertiary: 2, residential: 1, service: 0.5, other: 0.5 }

/** Ordinary cars passing through: in at one edge node, out at another, spread evenly over the run. */
function throughArrivals(
  roads: RoadNetwork,
  scenario: Scenario,
  edges: number[],
  edgeDistance: Map<number, Float64Array>,
  rng: () => number,
  event: Arrival[],
): Arrival[] {
  const count = Math.round(((scenario.throughTrafficPerHour ?? 0) * scenario.durationMin) / 60)
  if (!(count > 0)) return event
  const index = new Map(roads.nodes.map((n, i) => [n.id, i]))
  const weight = new Map<number, number>()
  for (const s of roads.segments) {
    for (const id of [s.from, s.to]) {
      const node = index.get(id)
      if (node !== undefined) weight.set(node, Math.max(weight.get(node) ?? 0, KIND_WEIGHT[s.kind]))
    }
  }
  const exitsFrom = (from: number) => edges.filter((to) => to !== from && edgeDistance.get(to)![from] < Infinity)
  const entries = edges.filter((from) => exitsFrom(from).length > 0)
  if (entries.length === 0) return event
  const pick = (nodes: number[]) => {
    let r = rng() * nodes.reduce((sum, n) => sum + (weight.get(n) ?? 1), 0)
    for (const n of nodes) {
      r -= weight.get(n) ?? 1
      if (r <= 0) return n
    }
    return nodes[nodes.length - 1]
  }
  const through = Array.from({ length: count }, (_, i): Arrival => {
    const from = pick(entries)
    return { tSec: ((i + 0.5) / count) * scenario.durationMin * 60, isTwoWheeler: false, through: { from, to: pick(exitsFrom(from)) } }
  })
  return [...event, ...through].sort((a, b) => a.tSec - b.tSec)
}

function setOffThrough(traffic: Traffic, from: number, to: number): void {
  const vehicle: Vehicle = {
    units: 1,
    people: 0,
    stop: LEAVING,
    link: OFF_ROAD,
    pos: 0,
    stopAt: Infinity,
    holdUntil: -1,
    queueing: false,
    movedIn: -1,
    overflowed: false,
    through: true,
    exitNode: to,
  }
  const first = nextLink(traffic, vehicle, from)
  if (first < 0) return
  traffic.throughStarted++
  traffic.links[first].outside.push(vehicle)
}
