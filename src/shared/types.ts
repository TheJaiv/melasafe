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
  /** parking only: number of cars. */
  capacity?: number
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

export interface Layout {
  version: 1
  name: string
  origin: LatLng
  /** Area where people are simulated (at most about 300 x 300 m). */
  walkArea: Box
  elements: LayoutElement[]
  /** Roads within about 1 to 1.5 km of the venue. */
  roads: RoadNetwork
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
}

export interface SimResult {
  metrics: Metrics
  /** Empty when `SimOptions.fast` is set. */
  frames: Frame[]
  /** Plain-English problems to show the user, e.g. people who had no way through. */
  warnings?: string[]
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
}

/** Body of POST /api/advise. */
export interface AdviseRequest {
  layout: Layout
  scenario: Scenario
  before: Metrics
  after?: Metrics
  fix?: Fix
  language: Language
}
