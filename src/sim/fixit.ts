import type { Fix, FixResult, Layout, LayoutElement, RoadSegment, Scenario, SimResult, Vec2 } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from './engine'
import { score } from './score'
import { arrivalTimes } from './crowd'
import { expectedPeople, safeLimit } from './safeLimit'

// Fix it: try a handful of changes to the layout, run the event again for each,
// and keep the ones that are safer. Every change is plain data (`Fix`), so the
// same fix can be shown to a person, applied, and written about by the advisor.

const FAST = { ...DEFAULT_SIM_OPTIONS, fast: true }

// Two sizes of widening are tried, because a small one can change nothing. (A13 once found that
// on the Pushkar steps only 16 m helped, cutting crush time from 99 to 51 minutes. That no longer
// holds: since A20 and A21 the sanctum's 40 a minute is the limit, so on Pushkar no widening
// passes the Safer rule and only stagger-arrivals does. The two sizes are kept for other venues.)
const WIDEN_FACTORS = [2, 4]
const MAX_WIDEN_M = 20 // the biggest opening the 4 times option will make
const MOVE_DROPOFF_M = 50
const MOVE_PARKING_M = 40
const EXIT_WIDTH_M = 4
const NEAR_GATE_M = 12 // a new exit this close to a gate is no use
const ROAD_NEAR_GATE_M = 40
const BARRIER_LENGTH_M = 30
const ROAD_EDGE_M = 5 // a barrier stands this far from the middle of a road
const MIN_ROAD_M = 40 // shorter roads are not worth one-waying
const MAX_EXITS = 2
const MAX_ROADS = 1
const MAX_STAGGER_FACTOR = 2 // never ask for more than twice the arrival window the organiser planned
const STAGGER_STEP_MIN = 5
const DWELL_MIN = 5 // how long a person stays at the target (crowd.ts), to turn a safe head-count into a rate
const BATCH_EVERY_MIN = 5
const PEN_PEOPLE_PER_M2 = 2 // comfortable standing density, for sizing a holding area
const SHUTTLE_ROAD_REACH_M = 150 // roads this close to the gate are the ones worth closing
const MAX_SHUTTLES = 3

// ---------------------------------------------------------------- candidates

/** Up to about 20 changes worth trying on this layout. */
export function candidateFixes(layout: Layout): Fix[] {
  return [
    ...gateFixes(layout),
    ...exitFixes(layout),
    ...barrierFixes(layout),
    ...dropoffFixes(layout),
    ...parkingFixes(layout),
    ...roadFixes(layout),
    // close-road-shuttle is not offered any more (DECISIONS Sat 09:45: its ride is not simulated, so the
    // gain is unchecked). `shuttleFixes` and `applyFix` stay for old rows and a later task.
  ]
}

function gateFixes(layout: Layout): Fix[] {
  const fixes: Fix[] = []
  for (const gate of ofKind(layout, 'gate')) {
    const width = gateWidth(gate)
    const name = gate.label ?? 'gate'
    if (width <= 0) continue
    for (const factor of WIDEN_FACTORS) {
      const to = width * factor
      if (factor > 2 && to > MAX_WIDEN_M) continue
      fixes.push({
        kind: 'widen-gate',
        targetId: gate.id,
        params: { from: round(width), to: round(to) },
        description: `Widen the ${name} from ${round(width)} m to ${round(to)} m`,
      })
    }
    if (gate.role === undefined || gate.role === 'both') {
      const offset = exitOffset(layout, gate)
      if (offset) {
        fixes.push({
          kind: 'split-entry-exit',
          targetId: gate.id,
          params: offset,
          description: `Make the ${name} entry only, and add a separate exit gate ${round(Math.hypot(offset.dx, offset.dy))} m beside it`,
        })
      }
    }
  }
  return fixes
}

/** Where a separate exit would go: beside the gate, preferably where there is wall. */
function exitOffset(layout: Layout, gate: LayoutElement): { dx: number; dy: number } | undefined {
  const { a, b } = gateEnds(gate)
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  if (length === 0) return undefined
  const step = gateWidth(gate) + 2
  const along = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const options = [1, -1].map((side) => ({ dx: along.x * step * side, dy: along.y * step * side }))
  const onWall = (o: { dx: number; dy: number }) => distanceToWalls(layout, { x: mid.x + o.dx, y: mid.y + o.dy }) < 1
  return options.find(onWall) ?? options[0]
}

/** Exits on the walls furthest from the gates. */
function exitFixes(layout: Layout): Fix[] {
  const gates = ofKind(layout, 'gate')
  const spots: { wall: LayoutElement; mid: Vec2; along: Vec2; far: number }[] = []
  for (const wall of ofKind(layout, 'wall')) {
    for (let i = 1; i < wall.points.length; i++) {
      const a = wall.points[i - 1]
      const b = wall.points[i]
      const length = Math.hypot(b.x - a.x, b.y - a.y)
      if (length < 3 * EXIT_WIDTH_M) continue
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const far = Math.min(Infinity, ...gates.map((g) => Math.hypot(mid.x - centre(g).x, mid.y - centre(g).y)))
      if (far < NEAR_GATE_M) continue
      spots.push({ wall, mid, along: { x: (b.x - a.x) / length, y: (b.y - a.y) / length }, far })
    }
  }
  spots.sort((p, q) => q.far - p.far)
  return spots.slice(0, MAX_EXITS).map(({ wall, mid, along }) => ({
    kind: 'add-exit',
    targetId: wall.id,
    params: { x: round(mid.x), y: round(mid.y), ux: round(along.x, 3), uy: round(along.y, 3), width: EXIT_WIDTH_M },
    description: `Add an exit gate on the ${side(mid, layout)} wall`,
  }))
}

/** A barrier along the road in front of each gate, so the queue cannot spill onto the road. */
function barrierFixes(layout: Layout): Fix[] {
  const fixes: Fix[] = []
  for (const gate of ofKind(layout, 'gate').slice(0, 2)) {
    const mid = centre(gate)
    const nearest = roadsNear(layout, mid, ROAD_NEAR_GATE_M)[0]
    if (!nearest) continue
    const { segment, at, direction } = nearest
    const normal = { x: -direction.y, y: direction.x }
    // On the gate's side of the road.
    const toGate = (mid.x - at.x) * normal.x + (mid.y - at.y) * normal.y
    const sign = toGate >= 0 ? 1 : -1
    const reach = ROAD_EDGE_M + roadHalfWidth(segment)
    const centreOfBarrier = { x: at.x + normal.x * sign * reach, y: at.y + normal.y * sign * reach }
    const half = BARRIER_LENGTH_M / 2
    const a = { x: centreOfBarrier.x - direction.x * half, y: centreOfBarrier.y - direction.y * half }
    const b = { x: centreOfBarrier.x + direction.x * half, y: centreOfBarrier.y + direction.y * half }
    fixes.push({
      kind: 'add-barrier',
      targetId: gate.id,
      params: { ax: round(a.x), ay: round(a.y), bx: round(b.x), by: round(b.y) },
      description: `Put a barrier along ${segment.name ?? 'the road'} in front of the ${gate.label ?? 'gate'}, to keep the queue off the road`,
    })
  }
  return fixes
}

function dropoffFixes(layout: Layout): Fix[] {
  const fixes: Fix[] = []
  for (const dropoff of ofKind(layout, 'dropoff')) {
    const segment = layout.roads.segments.find((s) => s.id === dropoff.roadId) ?? roadsNear(layout, dropoff.points[0], 20)[0]?.segment
    if (!segment || !dropoff.points[0]) continue
    const total = polylineLength(segment.points)
    const here = alongPolyline(segment.points, dropoff.points[0])
    for (const sign of [-1, 1]) {
      const to = Math.min(total - 10, Math.max(10, here + sign * MOVE_DROPOFF_M))
      if (Math.abs(to - here) < 10) continue
      const p = pointAtDistance(segment.points, to)
      fixes.push({
        kind: 'move-dropoff',
        targetId: dropoff.id,
        params: { x: round(p.p.x), y: round(p.p.y), roadId: segment.id },
        description: `Move the ${dropoff.label ?? 'drop-off'} ${round(Math.abs(to - here))} m ${compass(p.p.x - dropoff.points[0].x, p.p.y - dropoff.points[0].y)} along ${segment.name ?? 'the road'}`,
      })
    }
  }
  return fixes
}

function parkingFixes(layout: Layout): Fix[] {
  const gate = ofKind(layout, 'gate')[0]
  if (!gate) return []
  const to = centre(gate)
  const fixes: Fix[] = []
  for (const lot of ofKind(layout, 'parking')) {
    const from = polygonCentre(lot.points)
    const away = Math.hypot(from.x - to.x, from.y - to.y)
    if (away === 0) continue
    for (const sign of [1, -1]) {
      // Towards the gate, or away from it.
      const dx = ((to.x - from.x) / away) * MOVE_PARKING_M * sign
      const dy = ((to.y - from.y) / away) * MOVE_PARKING_M * sign
      if (sign > 0 && away < 2 * MOVE_PARKING_M) continue
      fixes.push({
        kind: 'move-parking',
        targetId: lot.id,
        params: { dx: round(dx), dy: round(dy) },
        description: `Move the ${lot.label ?? 'parking'} ${MOVE_PARKING_M} m ${sign > 0 ? 'closer to' : 'further from'} the ${gate.label ?? 'gate'}`,
      })
    }
  }
  return fixes
}

/** One-way and one-lane-closed changes on the roads that run through the walk area. */
function roadFixes(layout: Layout): Fix[] {
  const { min, max } = layout.walkArea
  const inside = layout.roads.segments
    .filter((s) => polylineLength(s.points) >= MIN_ROAD_M && s.points.some((p) => p.x >= min.x && p.x <= max.x && p.y >= min.y && p.y <= max.y))
    .sort((p, q) => q.lanes - p.lanes)
    .slice(0, MAX_ROADS)
  const fixes: Fix[] = []
  for (const segment of inside) {
    const name = segment.name ?? 'the road'
    if (!segment.oneway) {
      for (const reverse of [0, 1]) {
        const way = reverse ? [segment.points.at(-1)!, segment.points[0]] : [segment.points[0], segment.points.at(-1)!]
        fixes.push({
          kind: 'one-way-road',
          targetId: segment.id,
          params: { reverse },
          description: `Make ${name} one-way towards the ${compass(way[1].x - way[0].x, way[1].y - way[0].y)}`,
        })
      }
    }
    if (segment.lanes >= 2) {
      fixes.push({
        kind: 'close-lane',
        targetId: segment.id,
        params: { lanes: segment.lanes - 1 },
        description: `Close one lane of ${name}, from ${segment.lanes} lanes to ${segment.lanes - 1}`,
      })
    }
  }
  return fixes
}

// ---------------------------------------------------------------- applying

/** The layout with one fix made. Returns a copy; the input is not changed. */
export function applyFix(layout: Layout, fix: Fix): Layout {
  const p = fix.params
  const num = (key: string) => Number(p[key])
  const edit = (change: (e: LayoutElement) => LayoutElement): Layout => ({
    ...layout,
    elements: layout.elements.map((e) => (e.id === fix.targetId ? change(e) : e)),
  })
  const addElement = (element: LayoutElement): Layout => ({ ...layout, elements: [...layout.elements, element] })
  const editRoad = (change: (s: RoadSegment) => RoadSegment): Layout => ({
    ...layout,
    roads: { ...layout.roads, segments: layout.roads.segments.map((s) => (s.id === fix.targetId ? change(s) : s)) },
  })

  switch (fix.kind) {
    case 'widen-gate':
      return edit((e) => ({ ...e, width: p.to === undefined ? gateWidth(e) * 2 : num('to') }))
    case 'split-entry-exit': {
      const gate = layout.elements.find((e) => e.id === fix.targetId)
      if (!gate) return layout
      const moved = gate.points.map((q) => ({ x: q.x + num('dx'), y: q.y + num('dy') }))
      const exit: LayoutElement = { ...gate, id: `${gate.id}-exit`, role: 'exit', points: moved, label: `${gate.label ?? 'Gate'} exit` }
      const entryOnly = edit((e) => ({ ...e, role: 'entry' }))
      return { ...entryOnly, elements: [...entryOnly.elements, exit] }
    }
    case 'add-exit': {
      const half = num('width') / 2
      const mid = { x: num('x'), y: num('y') }
      return addElement({
        id: `exit-${Math.round(mid.x)}-${Math.round(mid.y)}`,
        kind: 'gate',
        role: 'exit',
        width: num('width'),
        label: 'New exit',
        points: [
          { x: mid.x - num('ux') * half, y: mid.y - num('uy') * half },
          { x: mid.x + num('ux') * half, y: mid.y + num('uy') * half },
        ],
      })
    }
    case 'add-barrier':
      return addElement({
        id: `barrier-${fix.targetId}`,
        kind: 'barrier',
        label: 'Queue barrier',
        points: [{ x: num('ax'), y: num('ay') }, { x: num('bx'), y: num('by') }],
      })
    case 'move-dropoff':
      return edit((e) => ({ ...e, points: [{ x: num('x'), y: num('y') }], roadId: String(p.roadId) }))
    case 'move-parking':
      return edit((e) => ({ ...e, points: e.points.map((q) => ({ x: q.x + num('dx'), y: q.y + num('dy') })) }))
    case 'one-way-road':
      return editRoad((s) =>
        p.reverse
          ? { ...s, oneway: true, from: s.to, to: s.from, points: s.points.toReversed() }
          : { ...s, oneway: true },
      )
    case 'close-lane':
      return editRoad((s) => ({ ...s, lanes: Math.max(1, num('lanes')) }))
    case 'meter-entry':
      return edit((e) => ({ ...e, throughputPerMin: num('perMin') }))
    case 'close-road-shuttle': {
      const stop: LayoutElement = {
        id: `shuttle-${fix.targetId}`,
        kind: 'dropoff',
        label: 'Shuttle stop',
        points: [{ x: num('x'), y: num('y') }],
        roadId: String(p.roadId),
      }
      // The road is closed to cars: drop it, and the drop-offs that were on it.
      return {
        ...layout,
        elements: [...layout.elements.filter((e) => !(e.kind === 'dropoff' && e.roadId === fix.targetId)), stop],
        roads: { ...layout.roads, segments: layout.roads.segments.filter((s) => s.id !== fix.targetId) },
      }
    }
    case 'stagger-arrivals':
    case 'holding-area':
      return layout // these change the event, not the layout: see applyStagger and applyHolding
  }
}

/**
 * Close the roads nearest the gate to cars and set people down at a shuttle stop on the next road
 * out. The shuttle ride is not simulated: people are set down at the stop and walk from there (A23).
 */
export function shuttleFixes(layout: Layout): Fix[] {
  const gate = ofKind(layout, 'gate')[0]
  if (!gate) return []
  const mid = centre(gate)
  const nodes = new Map(layout.roads.nodes.map((n) => [n.id, n]))
  const near = roadsNear(layout, mid, SHUTTLE_ROAD_REACH_M).filter((r) => !r.segment.oneway || r.segment.lanes >= 1)
  const fixes: Fix[] = []
  for (const { segment } of near) {
    if (fixes.length >= MAX_SHUTTLES) break
    const rest = layout.roads.segments.filter((s) => s.id !== segment.id)
    const touching = new Set(rest.flatMap((s) => [s.from, s.to]))
    // The nearest junction to the gate that is still on an open road, and is not the closed road's own end.
    const stop = layout.roads.nodes
      .filter((n) => touching.has(n.id) && !n.edge)
      .sort((a, b) => Math.hypot(a.p.x - mid.x, a.p.y - mid.y) - Math.hypot(b.p.x - mid.x, b.p.y - mid.y))[0]
    const road = stop && rest.find((s) => s.from === stop.id || s.to === stop.id)
    if (!stop || !road || !nodes.has(stop.id)) continue
    const away = Math.hypot(stop.p.x - mid.x, stop.p.y - mid.y)
    fixes.push({
      kind: 'close-road-shuttle',
      targetId: segment.id,
      params: { segmentId: segment.id, stopNodeId: stop.id, x: round(stop.p.x), y: round(stop.p.y), roadId: road.id },
      description: `Close ${segment.name ?? 'the road'} to cars and set people down at a shuttle stop ${Math.round(away)} m from the ${gate.label ?? 'gate'}`,
    })
  }
  return fixes
}

/** A gate cannot be metered below this, or the sum of all gates falls short of the crowd for hours. */
const MIN_METER_PER_MIN = 20

/** Ask volunteers to let only so many through each entry gate, sized from the safe limit: the head-count the layout holds at once, spread over the time each person stays. */
export function meterFixes(layout: Layout, limit: number): Fix[] {
  const entries = ofKind(layout, 'gate').filter((g) => g.role !== 'exit')
  if (entries.length === 0 || limit <= 0) return []
  const each = limit / DWELL_MIN / entries.length
  const fixes: Fix[] = []
  for (const gate of entries.slice(0, 3)) {
    const capacity = (82 * gateWidth(gate)) // the metre-width flow of grid.ts, per minute
    const perMin = Math.max(MIN_METER_PER_MIN, Math.round(each / 5) * 5)
    if (perMin >= capacity * 0.9) continue // already slower than the gate, nothing to meter
    fixes.push({
      kind: 'meter-entry',
      targetId: gate.id,
      params: { perMin },
      description: `Let ${perMin} people a minute through the ${gate.label ?? 'gate'}, with volunteers at the gate`,
    })
  }
  return fixes
}

/**
 * People on foot wait in a pen and are let in in batches, at the rate the layout can take
 * (the target's own throughput if it has one, else the safe limit over the dwell time). The
 * pen is not simulated: its size is worked out from the backlog and put in the description (A23).
 */
export function holdingFix(layout: Layout, scenario: Scenario, limit: number): Fix | undefined {
  const planned = scenario.arrivalEndMin - scenario.arrivalStartMin
  if (scenario.mode === 'exit-all' || planned <= 0 || scenario.walkers === 0) return undefined
  const targetRate = ofKind(layout, 'target').reduce((sum, t) => sum + (t.throughputPerMin ?? 0), 0)
  // The rate for people on foot: the target's own, or the safe head-count turned into a flow, but never above what the crowd arrives at.
  // People who come by car use the same rate and are not held, so people on foot get what is left of it.
  const byVehicle = (expectedPeople(scenario) - scenario.walkers) / planned // arrive anyway, at the planned pace
  let perMin = (targetRate > 0 ? targetRate : limit / DWELL_MIN) - byVehicle
  const cap = scenario.walkers / (MAX_STAGGER_FACTOR * planned) // not more than twice the planned window
  perMin = Math.max(perMin, cap)
  if (perMin <= 0 || perMin >= scenario.walkers / planned) return undefined // the planned pace is no faster than that
  const size = Math.max(1, Math.round((perMin * BATCH_EVERY_MIN) / 5) * 5)
  const batches = Math.ceil(scenario.walkers / size)
  const releases = Array.from({ length: batches }, (_, k) => scenario.arrivalStartMin * 60 + k * BATCH_EVERY_MIN * 60)
  const pen = penSize(scenario, size, releases)
  return {
    kind: 'holding-area',
    targetId: 'arrivals',
    params: { size, everyMin: BATCH_EVERY_MIN, penM2: pen },
    description: `Hold people ${holdingPlace(layout, pen)}, and let in ${size} every ${BATCH_EVERY_MIN} minutes`,
  }
}

/** A lawn, park or pitch this far from a way in can hold its queue. */
const HOLD_WITHIN_M = 100

/** Where to hold people: "in a pen of about 1100 m² before the entrance", or on open ground near it when the map shows some that
 * is big enough (A38): "on the open ground east of Entrance 1 (about 1,900 m²)". */
function holdingPlace(layout: Layout, pen: number): string {
  const middle = (pts: Vec2[]) => ({ x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length })
  const targets = ofKind(layout, 'target').filter((t) => t.points.length > 2)
  const gates = ofKind(layout, 'gate').filter((g) => g.role !== 'exit' && g.points.length > 0)
  const doors = (gates.length > 0 ? gates : targets).map((e) => ({ at: middle(e.points), name: (e.label ?? (e.kind === 'gate' ? 'the gate' : 'the event area')).replace(/\s*\(.*\)$/, '') }))
  let best: { away: number; text: string } | undefined
  for (const ground of layout.openGround ?? []) {
    const m2 = Math.abs(ground.reduce((a, p, i) => a + p.x * ground[(i + 1) % ground.length].y - ground[(i + 1) % ground.length].x * p.y, 0)) / 2
    // Not the place people are going to itself, and only ground that holds them all at PEN_PEOPLE_PER_M2.
    if (m2 < pen || targets.some((t) => insideShape(middle(t.points), ground) || insideShape(middle(ground), t.points))) continue
    const c = middle(ground)
    for (const d of doors) {
      const away = Math.min(...ground.map((p) => Math.hypot(p.x - d.at.x, p.y - d.at.y)))
      if (away > HOLD_WITHIN_M || (best && best.away <= away)) continue
      const [dx, dy] = [c.x - d.at.x, c.y - d.at.y]
      const side = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'east' : 'west') : dy >= 0 ? 'north' : 'south'
      best = { away, text: `on the open ground ${side} of ${d.name} (about ${(Math.round(m2 / 50) * 50).toLocaleString('en-IN')} m²)` }
    }
  }
  return best?.text ?? `in a pen of about ${pen} m² before the entrance`
}

function insideShape(p: Vec2, shape: Vec2[]): boolean {
  let inside = false
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const a = shape[i]
    const b = shape[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** The event with batched entry: same people, `size` every `everyMin` minutes. Returns a copy. */
export function applyHolding(scenario: Scenario, fix: Fix): Scenario {
  const size = Number(fix.params.size)
  const everyMin = Number(fix.params.everyMin)
  const planned = scenario.arrivalEndMin - scenario.arrivalStartMin
  const lastBatch = Math.max(0, Math.ceil(scenario.walkers / size) - 1)
  const window = lastBatch * everyMin
  return {
    ...scenario,
    releaseBatch: { size, everyMin },
    arrivalEndMin: scenario.arrivalStartMin + Math.max(window, planned),
    durationMin: scenario.durationMin + Math.max(0, window - planned),
  }
}

/** Square metres to hold the biggest backlog (who has come, minus who has been let in) at a comfortable 2 a m². */
function penSize(scenario: Scenario, size: number, releases: number[]): number {
  const came = arrivalTimes({ ...scenario, releaseBatch: undefined }, scenario.walkers, true)
  let worst = 0
  let released = 0
  let next = 0
  for (let i = 0; i < came.length; i++) {
    while (next < releases.length && releases[next] <= came[i]) {
      released += size
      next++
    }
    worst = Math.max(worst, i + 1 - released)
  }
  return Math.ceil(worst / PEN_PEOPLE_PER_M2 / 50) * 50
}

/**
 * Let the same people in over a longer window, evenly, instead of in a rush. The window comes from
 * the safe limit (A14): if the layout holds a share f of the crowd at the planned pace, the same pace
 * is reached by spreading everyone over window / f. Capped at twice the planned window, and nothing
 * is suggested when the event is already safe (or has no arrival window to stretch).
 */
export function staggerFix(layout: Layout, scenario: Scenario, knownLimit?: number): Fix | undefined {
  const planned = scenario.arrivalEndMin - scenario.arrivalStartMin
  const people = expectedPeople(scenario)
  if (scenario.mode === 'exit-all' || planned <= 0 || people === 0) return undefined
  const limit = knownLimit ?? safeLimit(layout, scenario).people
  const ratio = limit > 0 ? people / limit : MAX_STAGGER_FACTOR
  if (ratio <= 1) return undefined
  const window = Math.ceil((planned * Math.min(MAX_STAGGER_FACTOR, ratio)) / STAGGER_STEP_MIN) * STAGGER_STEP_MIN
  const was = scenario.mode === 'rush' ? `a ${Math.round(planned * 0.2)} minute rush` : `${duration(planned)}`
  return {
    kind: 'stagger-arrivals',
    targetId: 'arrivals',
    params: { window, mode: 'normal' },
    description: `Let people in over ${duration(window)}, in steady waves, instead of ${was}`,
  }
}

/** The event with a stagger fix made: same people, spread evenly over the new window. Returns a copy. */
export function applyStagger(scenario: Scenario, fix: Fix): Scenario {
  const planned = scenario.arrivalEndMin - scenario.arrivalStartMin
  const window = Number(fix.params.window)
  return {
    ...scenario,
    mode: 'normal',
    arrivalEndMin: scenario.arrivalStartMin + window,
    // The people who arrive last still get the time the planned run gave them to leave.
    durationMin: scenario.durationMin + (window - planned),
  }
}

function duration(minutes: number): string {
  if (minutes < 90) return `${Math.round(minutes)} minutes`
  const hours = Math.round((minutes / 60) * 2) / 2
  return `${hours} hours`
}

// ---------------------------------------------------------------- searching

/** One change, run. `warnings` counts that run's warnings, so `pickBest` can drop a change that adds some. */
export interface TriedFix {
  warnings: number
  result: FixResult
}

function tryChange(fix: Fix, changed: Layout, changedScenario: Scenario, scenario: Scenario): TriedFix {
  const run = runSimulation(changed, changedScenario, FAST)
  const changesEvent = changedScenario !== scenario
  return {
    warnings: run.warnings?.length ?? 0,
    result: { fix, layout: changed, metrics: run.metrics, score: score(run.metrics), ...(changesEvent ? { scenario: changedScenario } : {}) },
  }
}

/** One change from `candidateFixes`, run. It does not depend on the others, so they can run side by side. */
export function tryCandidate(layout: Layout, scenario: Scenario, fix: Fix): TriedFix {
  return tryChange(fix, applyFix(layout, fix), scenario, scenario)
}

/** The fixes that need the safe limit and change the event or how a gate is run: one search for the limit,
 * shared. Only worth calling when the layout as it is has time at crush risk. `onProgress` gets 0 to 1. */
export function tryEventFixes(layout: Layout, scenario: Scenario, onProgress?: (fraction: number) => void): TriedFix[] {
  const limit = safeLimit(layout, scenario, onProgress && ((f) => onProgress(0.8 * f))).people
  const eventFixes: { fix: Fix; layout: Layout; scenario: Scenario }[] = []
  const stagger = staggerFix(layout, scenario, limit)
  if (stagger) eventFixes.push({ fix: stagger, layout, scenario: applyStagger(scenario, stagger) })
  const holding = holdingFix(layout, scenario, limit)
  if (holding) eventFixes.push({ fix: holding, layout, scenario: applyHolding(scenario, holding) })
  for (const fix of meterFixes(layout, limit)) eventFixes.push({ fix, layout: applyFix(layout, fix), scenario })
  return eventFixes.map((e, i) => {
    const tried = tryChange(e.fix, e.layout, e.scenario, scenario)
    onProgress?.(0.8 + (0.2 * (i + 1)) / eventFixes.length)
    return tried
  })
}

/** The `k` safest of the changes tried, best first. Only changes that beat `baseline` (the score of the
 * layout as it is) and add no warnings beyond its `problems` count, and no two of the same kind. */
export function pickBest(tried: TriedFix[], baseline: number, problems: number, k: number): FixResult[] {
  // The best of each kind, so the list is a choice of different changes, not three exits.
  const better = tried
    .filter((t) => t.warnings <= problems && t.result.score < baseline)
    .map((t) => t.result)
    .sort((a, b) => a.score - b.score)
  return better.filter((r, i) => better.findIndex((other) => other.fix.kind === r.fix.kind) === i).slice(0, k)
}

/** Tries every candidate change and returns the `k` safest, best first. Only
 * changes that beat the layout as it is are returned, so the list may be short
 * or empty, and no two are of the same kind. A change that leaves more people or cars with no way through is
 * skipped, since that would only hide them. `before` is a fast run of the layout
 * as it is, if there already is one. In the app use `startFixSearch`, which does the
 * same work on several cores (`fixJobs.ts`). */
export function findBestFixes(
  layout: Layout,
  scenario: Scenario,
  k = 3,
  onProgress?: (fraction: number) => void,
  before: SimResult = runSimulation(layout, scenario, FAST),
): FixResult[] {
  const candidates = candidateFixes(layout)
  const tried = candidates.map((fix, i) => {
    onProgress?.(i / candidates.length)
    return tryCandidate(layout, scenario, fix)
  })
  if (before.metrics.minutesAboveDanger > 0) tried.push(...tryEventFixes(layout, scenario))
  onProgress?.(1)
  return pickBest(tried, score(before.metrics), before.warnings?.length ?? 0, k)
}

// ---------------------------------------------------------------- geometry

const ofKind = (layout: Layout, kind: LayoutElement['kind']) => layout.elements.filter((e) => e.kind === kind && e.points.length > 0)

function gateEnds(gate: LayoutElement): { a: Vec2; b: Vec2 } {
  return { a: gate.points[0], b: gate.points.at(-1)! }
}

function gateWidth(gate: LayoutElement): number {
  const { a, b } = gateEnds(gate)
  return gate.width ?? Math.hypot(b.x - a.x, b.y - a.y)
}

function centre(gate: LayoutElement): Vec2 {
  const { a, b } = gateEnds(gate)
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function polygonCentre(points: Vec2[]): Vec2 {
  return { x: points.reduce((s, q) => s + q.x, 0) / points.length, y: points.reduce((s, q) => s + q.y, 0) / points.length }
}

function distanceToWalls(layout: Layout, p: Vec2): number {
  let best = Infinity
  for (const wall of ofKind(layout, 'wall')) {
    for (let i = 1; i < wall.points.length; i++) best = Math.min(best, distanceToSegment(p, wall.points[i - 1], wall.points[i]))
  }
  return best
}

function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length))
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

function polylineLength(points: Vec2[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  return total
}

/** Metres along the polyline to the point nearest `p`. */
function alongPolyline(points: Vec2[], p: Vec2): number {
  let best = Infinity
  let at = 0
  let start = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const away = distanceToSegment(p, a, b)
    if (away < best) {
      best = away
      const t = length === 0 ? 0 : ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)
      at = start + length * Math.min(1, Math.max(0, t))
    }
    start += length
  }
  return at
}

function pointAtDistance(points: Vec2[], distance: number): { p: Vec2; direction: Vec2 } {
  let left = distance
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (length === 0) continue
    const direction = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
    if (left <= length || i === points.length - 1) {
      const t = Math.min(left, length)
      return { p: { x: a.x + direction.x * t, y: a.y + direction.y * t }, direction }
    }
    left -= length
  }
  return { p: points[0], direction: { x: 1, y: 0 } }
}

/** Roads within `within` metres of `p`, nearest first, with the nearest point and the road's direction there. */
function roadsNear(layout: Layout, p: Vec2, within: number) {
  const found = layout.roads.segments.flatMap((segment) => {
    const along = alongPolyline(segment.points, p)
    const { p: at, direction } = pointAtDistance(segment.points, along)
    const away = Math.hypot(p.x - at.x, p.y - at.y)
    return away <= within ? [{ segment, at, direction, away }] : []
  })
  return found.sort((a, b) => a.away - b.away)
}

function roadHalfWidth(segment: RoadSegment): number {
  return Math.max(2, segment.lanes * 1.75)
}

function compass(dx: number, dy: number): string {
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'east' : 'west'
  return dy >= 0 ? 'north' : 'south'
}

/** Which side of the venue a point on its wall is on. */
function side(p: Vec2, layout: Layout): string {
  const walls = ofKind(layout, 'wall').flatMap((w) => w.points)
  const middle = polygonCentre(walls.length > 0 ? walls : [{ x: 0, y: 0 }])
  return compass(p.x - middle.x, p.y - middle.y)
}

function round(value: number, places = 1): number {
  const k = 10 ** places
  return Math.round(value * k) / k
}
