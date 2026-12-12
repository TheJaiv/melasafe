// Shared contracts for every lane. Change these only through a board task
// (see AGENTS.md, "Shared files"), because all three agents build against them.
//
// Coordinates: metres in a local frame centred on the venue.
// x grows east, y grows north. `Layout.origin` is the lat/lng of (0, 0).

export type Vec2 = { x: number; y: number }
export type LatLng = { lat: number; lng: number }

/** Axis-aligned box in local metres. */
export type Box = { min: Vec2; max: Vec2 }

// ---------------------------------------------------------------- layout

export type ElementKind =
  | 'gate' // opening people walk through; polyline of 2 points across the opening
  | 'wall' // impassable polyline
  | 'barrier' // impassable polyline that organisers can add or move
  | 'stall' // impassable polygon (shops, prasad counters, stage)
  | 'parking' // polygon where cars park; needs `capacity`
  | 'dropoff' // single point on a road where cars stop and unload people
  | 'spawn' // single point where walking visitors appear (bus stand, lane mouth)
  | 'target' // polygon visitors are trying to reach (darshan area, ghat)

export type GateRole = 'entry' | 'exit' | 'both'

export interface LayoutElement {
  id: string
  kind: ElementKind
  /** gate/wall/barrier: polyline. stall/parking/target: closed polygon (first point not repeated). dropoff/spawn: one point. */
  points: Vec2[]
  /** gate: clear opening in metres (defaults to the polyline length). */
  width?: number
  /** gate only. */
  role?: GateRole
  /** parking: number of cars. target: the most people it holds (task A37). Once that many are in, its gates let nobody else
   * in and everyone still coming stays outside; people who got in stay to the end of the run. Targets that touch and have
   * the same label are one place, which holds the largest capacity written on its parts. Unset: no limit, as before. */
  capacity?: number
  /** target: people served per minute (darshan, ticket check). When set, people queue to get in
   * instead of everyone entering at once (task A21). gate: the most people let through a minute, even
   * if it is wide enough for more, because volunteers meter it (task A23). */
  throughputPerMin?: number
  /** target only: open ground, people walk in from any side (task B37). Otherwise, on a place of the user's own, it has walls on
   * its outline and people go in only by the gates on it. */
  open?: boolean
  /** target only, set at run time (B37, never saved): it has walls round it, so inside people walk round its corners to their spot. */
  walled?: boolean
  /** spawn only: how many of the people on foot arrive here, as a weight against the other arrival points (task A35). Unset is
   * 1. With 3 here and 1 at another point, 75% arrive here; 0 means nobody does. */
  share?: number
  /** dropoff only: id of the RoadSegment it sits on. */
  roadId?: string
  label?: string
}

export type RoadKind = 'primary' | 'secondary' | 'tertiary' | 'residential' | 'service' | 'other'

export interface RoadNode {
  id: string
  p: Vec2
  /** true where cars enter or leave the simulated area. */
  edge?: boolean
}

export interface RoadSegment {
  id: string
  from: string // RoadNode id
  to: string // RoadNode id
  /** Polyline from `from` to `to`, including both end points. */
  points: Vec2[]
  lanes: number
  oneway: boolean // true = only from -> to
  kind: RoadKind
  name?: string
}

export interface RoadNetwork {
  nodes: RoadNode[]
  segments: RoadSegment[]
}

/** A road or path people walk on (task A38). */
export interface Walkway {
  points: Vec2[]
  /** Metres. */
  width: number
}

export interface Layout {
  version: 1
  name: string
  origin: LatLng
  /** Area where people are simulated (at most about 300 x 300 m). */
  walkArea: Box
  elements: LayoutElement[]
  /** Roads within about 1 to 1.5 km of the venue. */
  roads: RoadNetwork
  /** Roads and paths people keep to (task A38), set at run time for a place of the user's own. Other ground is slower going, so
   * people use it when the paths are full or the way round is long. Absent: all open ground is the same, as before. */
  walkways?: Walkway[]
  /** Lawns, parks and pitches from the map (task A38), set at run time: where a crowd can be held. */
  openGround?: Vec2[][]
}

// ---------------------------------------------------------------- scenario

export type ScenarioMode = 'normal' | 'rush' | 'exit-all'

export interface Scenario {
  name: string
  mode: ScenarioMode
  /** Visitors arriving on foot (from spawn points). */
  walkers: number
  /** Cars arriving at the road edges; each unloads `peoplePerCar` at a dropoff or parking. */
  cars: number
  twoWheelers: number
  peoplePerCar: number
  /** Arrival window, minutes from the start of the run. */
  arrivalStartMin: number
  arrivalEndMin: number
  durationMin: number
  /** Same seed + same inputs must give the same result. */
  seed: number
  /** Local clock time the run starts, "HH:MM" 24-hour, e.g. "19:00". Used only to show plan times. */
  startClock?: string
  /** People on foot enter in batches (a holding area, task A23): `size` people every `everyMin` minutes, from the arrival start. */
  releaseBatch?: { size: number; everyMin: number }
  /** Share of cars that drop people off and leave instead of parking, 0 to 1. Default 0.6 (task A21). */
  dropoffShare?: number
  /** Ordinary cars per hour driving through the area, not going to the event (task A25). Default 0. */
  throughTrafficPerHour?: number
  /** People going in switch to a less crowded gate when the walk there beats the queue (task A36). Unset or false: everyone
   * takes the nearest way, worked out once, as before. */
  spreadToFreeGates?: boolean
}

// ---------------------------------------------------------------- results

/** Crowd density bands in people per square metre.
 * Crush risk starts at about 5/m^2 and 7/m^2 or more is very dangerous
 * (Fruin; Still). Flow starts to break down around 2-3/m^2. */
export const DENSITY_AMBER = 3
export const DENSITY_DANGER = 5
export const DENSITY_CRITICAL = 7

export interface SimOptions {
  cellSize: number // metres, default 1
  dtSec: number // simulation step, default 0.5
  frameEverySec: number // how often to record a Frame, default 2
  /** Coarser and faster, for Fix it and batch data generation. */
  fast: boolean
}

export const DEFAULT_SIM_OPTIONS: SimOptions = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: false }

export interface Frame {
  tSec: number
  /** Flat [x0, y0, x1, y1, ...] in local metres. */
  people: Float32Array
  cars: Float32Array
  /** Local density (people/m^2) for each person, same order as `people` pairs. */
  peopleDensity: Float32Array
  /** Fraction of capacity used, 0..1+, per RoadSegment id. */
  roadLoad: Record<string, number>
}

export interface Metrics {
  peakDensity: number // people/m^2
  peakDensityAt: Vec2
  peakDensityAtSec: number
  minutesAboveDanger: number // minutes with any area >= DENSITY_DANGER
  maxJamLengthM: number // longest queue of stopped cars, metres
  avgCarDelayMin: number
  timeToClearMin: number // until everyone reached their target (or left, for exit-all)
  /** Average delay of ordinary through traffic, minutes; only when `throughTrafficPerHour` > 0 (task A25). */
  throughDelayMin?: number
}

export interface SimResult {
  metrics: Metrics
  /** Empty when `SimOptions.fast` is set. */
  frames: Frame[]
  /** Plain-English problems to show the user, e.g. people who had no way through. */
  warnings?: string[]
  /** One entry per parking element: how full it got and when (task A15). */
  lots?: LotReport[]
  /** Vehicles that wanted to park but found every lot full (task A15). */
  overflowCars?: number
  /** Only when the scenario has `spreadToFreeGates` (task A36): everyone who got in, and how many of them by each gate. */
  gateEntries?: { people: number; byGate: Record<string, number> }
  /** Places with a `capacity` that filled up (task A37): when, and how many people had still not got in when the run ended. */
  full?: { label?: string; capacity: number; atMin: number; outside: number }[]
  /** An ambulance sent from the nearest main road to the venue at the busiest moment (task A25). */
  ambulance?: { fromNodeId: string; atMin: number; minutes: number | null; freeFlowMinutes: number | null }
}

export interface LotReport {
  lotId: string // LayoutElement id of the parking polygon
  carsParked: number
  /** Seconds from the start of the run when the lot filled up; absent if it never did. */
  fullAtSec?: number
}

// ---------------------------------------------------------------- fixes

export type FixKind =
  | 'widen-gate'
  | 'split-entry-exit'
  | 'add-exit'
  | 'add-barrier'
  | 'move-dropoff'
  | 'one-way-road'
  | 'close-lane'
  | 'move-parking'
  | 'stagger-arrivals'
  | 'meter-entry' // a gate lets only so many through a minute (A23); params { perMin }
  | 'holding-area' // people wait in a pen and are let in in batches (A23); changes the scenario
  | 'close-road-shuttle' // a road is closed to cars, people are set down at a shuttle stop (A23); params { segmentId, stopNodeId, x, y }

export interface Fix {
  kind: FixKind
  /** id of the LayoutElement or RoadSegment it changes. */
  targetId: string
  params: Record<string, number | string>
  /** Plain-English one-liner, e.g. "Widen the north gate from 3 m to 6 m". */
  description: string
}

export interface FixResult {
  fix: Fix
  layout: Layout
  metrics: Metrics
  /** Lower is safer. Defined by `score()` in src/sim/score.ts. */
  score: number
  /** Set when the fix changes the event itself, not the layout (`stagger-arrivals`): the run, and "Use this", must use it. */
  scenario?: Scenario
}

// ---------------------------------------------------------------- AI advice

export type Language = 'en' | 'hi' | 'mr' | 'gu' | 'ta' | 'bn'

export interface SafetyPlan {
  language: Language
  summary: string
  changes: string[]
  volunteerSpots: { p: Vec2; note: string }[]
  announcements: string[]
  /** Which model wrote it, e.g. "adaption:gemma-4-31b-it" or "melasafe-advisor-v1". */
  model: string
  // The fields below are filled only when the request carries an `eventPlan` (task C11).
  /** Message for guests to forward on WhatsApp: time, which gate, where to park. */
  guestMessage?: string
  /** Notice for residents or regular visitors: roads to keep clear, where not to park. */
  residentMessage?: string
  /** Banner text per PlanSign id, at most 4 words. Arrows are drawn by the app, never written. */
  signTexts?: { id: string; text: string }[]
  /** Duty card per PlanPost id, at most 2 short lines. */
  postCards?: { id: string; text: string }[]
  /** Traffic advisory in the style police publish, when the request carries `trafficPlan` (task C15). */
  trafficAdvisory?: string
  /** One message per arrival slot, when the request carries `slots` (task C15). */
  slotMessages?: { fromMin: number; text: string }[]
}

/** Body of POST /api/advise. */
export interface AdviseRequest {
  layout: Layout
  scenario: Scenario
  before: Metrics
  after?: Metrics
  fix?: Fix
  language: Language
  /** When present, /api/advise also writes the messages, banner texts and duty cards (task C11). */
  eventPlan?: EventPlan
  /** When present, /api/advise also writes the traffic advisory (task C15). */
  trafficPlan?: TrafficPlan
  /** Arrival slots from a stagger-arrivals fix, when the user picked one (task C15). */
  slots?: ArrivalSlot[]
}

// ---------------------------------------------------------------- traffic plan (tasks A25, A26)
// The advisory police publish before big events: closed roads, one-way loops,
// diversions, remote parking with a shuttle, and a lane kept clear for ambulances.

export interface TrafficNumbers {
  maxJamLengthM: number
  /** Average delay of cars coming to the event. */
  avgCarDelayMin: number
  /** Average delay of through traffic (not coming to the event). */
  throughDelayMin: number
  /** Ambulance from the main road to the venue at the busiest moment; null if it cannot get there. */
  ambulanceMin: number | null
}

export interface TrafficPlan {
  /** RoadSegment ids closed to vehicles (a walking zone). */
  closedSegments: string[]
  /** One-way streets: segment id and the node traffic leaves from. */
  oneWay: { segmentId: string; fromNodeId: string }[]
  /** Segments where roadside parking is banned, so they keep their full width. */
  noParking: string[]
  /** Ordered segment ids kept clear for ambulances, from the main road to the venue. */
  emergencyRoute: string[]
  /** Where through traffic is sent instead, as ordered segment ids with a plain label. */
  diversions: { label: string; via: string[] }[]
  /** Parking away from the venue, with a shuttle to a stop near it. */
  remoteParking?: { nodeId: string; label: string; shuttleStop: Vec2; shuttleEveryMin: number }
  before: TrafficNumbers
  after: TrafficNumbers
}

/** One arrival slot sent to a group of guests or devotees (task C15). */
export interface ArrivalSlot {
  /** Minutes from the start of the run. */
  fromMin: number
  toMin: number
  gateId: string
  /** Parking element id, when the slot is for people coming by car. */
  lotId?: string
  people: number
}

// ---------------------------------------------------------------- event plan
// What an organiser takes away from a run: where cars park, where banners and
// barricades go, where volunteers stand, and when. Built by `buildEventPlan()`
// (task A18) from a full run. Positions are local metres, like everything else.

/** Arrow on a printed banner, as seen by the person walking or driving up to it. */
export type SignArrow = 'straight' | 'left' | 'right'
export type SignKind = 'event' | 'parking' | 'exit' | 'drop-off' | 'no-parking'

export interface PlanSign {
  id: string // "S1", "S2", ...
  p: Vec2
  /** Map direction the route goes on from here, degrees: 0 = north, 90 = east. */
  headingDeg: number
  arrow: SignArrow
  audience: 'walk' | 'drive'
  kind: SignKind
  /** Short English text, e.g. "Parking B" or "Event lawn". */
  label: string
}

export type BarricadeKind = 'queue' | 'split' | 'block' | 'crossing'

export interface PlanBarricade {
  id: string // "B1", ...
  /** Polyline. */
  points: Vec2[]
  kind: BarricadeKind
  /** Plain English, e.g. "Keeps people coming in apart from people leaving". */
  reason: string
}

export interface PlanLot {
  lotId: string // LayoutElement id of the parking polygon
  label: string // "Parking A"
  capacity: number
  carsParked: number
  /** Minutes from the start of the run when the lot filled up; absent if it never did. */
  fullAtMin?: number
  /** 1 = cars are sent here first. */
  fillOrder: number
}

export interface PlanPost {
  id: string // "V1", ...
  p: Vec2
  /** Volunteers or guards needed here. */
  people: number
  /** Plain English, e.g. "Close Parking A when full and send cars to Parking B". */
  duty: string
  /** Gate posts only (task A30): "if more than `people` have gone in by `byClock`, close for 5 minutes". */
  stopEntry?: { byClock: string; people: number }[]
}

export interface PlanTimeItem {
  /** Minutes from the start of the run; the app shows clock times from `Scenario.startClock`. */
  atMin: number
  untilMin?: number
  text: string
}

export interface EventPlan {
  verdict: 'safe' | 'tight' | 'unsafe'
  /** Everyone the run brings: walkers plus people arriving by car and two-wheeler. */
  expectedPeople: number
  /** Most people this layout holds with no area at crush risk (task A14); null until checked. */
  safeLimit: number | null
  parking: PlanLot[]
  /** Vehicles that found no space in any lot. */
  overflowCars: number
  signs: PlanSign[]
  barricades: PlanBarricade[]
  posts: PlanPost[]
  timeline: PlanTimeItem[]
  /** Spread over several runs (task A22). Absent until computed. */
  range?: RunRange
  /** The safe limit as a range, rounded (task A28). Screens show this, never `safeLimit` to the unit. */
  safeLimitRange?: { low: number; high: number }
  /** "If more come" (task A29): the same plan run at 1x, 1.5x, 2x and 3x the expected crowd. */
  ladder?: LadderStep[]
  /** One plain line on what sets the limit, with its two numbers (task A28), e.g.
   * "At the peak 43 people a minute reach the sanctum, which lets in 40 a minute (our assumption)". */
  limitBecause?: string
  /** When the crowd is fine but cars overflow, `limitBecause` is the parking and the crowd's own line moves here (task A33). */
  crowdNote?: string
}

/** One rung of "If more come" (task A29). */
export interface LadderStep {
  /** Multiple of the expected crowd: 1, 1.5, 2, 3. */
  factor: number
  people: number
  runs: number
  /** Runs with at least 1 minute at or above DENSITY_DANGER somewhere. */
  crushRuns: number
  minutesAboveDanger: { min: number; max: number }
  /** Earliest minute from the start at which any run reaches DENSITY_DANGER. */
  firstCrushAtMin?: number
  /** Where that happens, in plain words, e.g. "the south exit stairs". */
  where?: string
}

/** How much the answer moves across seeds and a +-20% crowd (task A22). Show this, not one exact number. */
export interface RunRange {
  runs: number
  /** Runs with at least 1 minute at or above DENSITY_DANGER somewhere. */
  crushRuns: number
  minutesAboveDanger: { min: number; max: number }
  maxJamLengthM: { min: number; max: number }
  timeToClearMin: { min: number; max: number }
  /** Some run hit the model's density ceiling: show "8 or more (model limit)", never "8.0". */
  peakAtCap: boolean
}
