import { DEFAULT_SIM_OPTIONS, DENSITY_AMBER, type Fix, type Layout, type LayoutElement, type PlanBarricade, type PlanPost, type PlanSign, type Scenario, type SimResult, type Vec2 } from '../shared/types'
import { runSimulation } from './engine'
import { crowdGates, gateWidth, peakCarsPerMin, peakPerMin } from './flow'
import { score } from './score'
import { spawnShares } from './shares'
import { stopEntryChecks, type GateShare } from './stopEntry'
import { centroid, dist, exitRoute, gatesAlong, lengthOf, locate, parkingLabel, pointAt, usedLots, walkOrigins, walkRoute } from './signs'

// Where barricades go and why, and where volunteers or guards stand and what
// each one does. Barricades follow the crowd's trouble spots (A16 supplies the
// walking routes); posts cover every gate, lot entrance and road crossing.

const CELL_M = 2 // hotspot grid
const HOTSPOT_SEC = 120 // time at or above DENSITY_AMBER for a cell to count
const CLUSTER_M = 10
const MAX_BARRICADES = 10
const SPLIT_NEAR_M = 15
const SPLIT_HALF_M = 10
const QUEUE_NEAR_M = 20
const QUEUE_LEN_M = 15
const QUEUE_GAP_M = 1.2
const BUSY_ROAD = 0.3 // peak share of road capacity
const CROSSING_GAP_M = 4
const CROSSING_LEN_M = 10
const MERGE_CROSSING_M = 15
const MERGE_POST_M = 10
const HOTSPOT_POSTS = 2
const COVERED_M = 15
// Sizes of the on-the-day team (A28). Rules of thumb of ours, not a standard; the posts say so.
const PEOPLE_PER_GATE_VOLUNTEER = 30 // people a minute at the peak
const BUSY_GATE_PART = 0.01 // with spreading on (A36), a gate that let in this part of the crowd gets a volunteer
const CARS_PER_LOT_VOLUNTEER = 8 // cars a minute at the peak
const PEOPLE_PER_HOTSPOT_VOLUNTEER = 60
const PEOPLE_PER_CROSSING = 60 // one crossing per this many people a minute, so a small party gets one
const MAX_CROSSINGS = 4
/** The duty of a post in the road, where nobody should wait. */
export const CROSSING_DUTY = 'Stop cars while people cross'
const CHECK_TOLERANCE = 0.01 // a barricade run scoring within 1% of no barricades is not worse

export interface Hotspot {
  p: Vec2
  /** Seconds the busiest cell of the cluster spent at amber or worse. */
  sec: number
}

const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y })
const unit = (v: Vec2): Vec2 => {
  const n = Math.hypot(v.x, v.y)
  return n === 0 ? { x: 0, y: 0 } : { x: v.x / n, y: v.y / n }
}
const add = (a: Vec2, v: Vec2, k: number): Vec2 => ({ x: round(a.x + v.x * k), y: round(a.y + v.y * k) })
const round = (n: number) => Math.round(n * 100) / 100
const mid = (pts: Vec2[]): Vec2 => pointAt(pts, lengthOf(pts) / 2)

/** Areas that stayed at amber density or worse for 2 minutes or more, clusters within 10 m merged, busiest first. */
export function findHotspots(result: SimResult): Hotspot[] {
  const dwell = new Map<string, number>()
  const { frames } = result
  frames.forEach((f, i) => {
    const dt = i + 1 < frames.length ? frames[i + 1].tSec - f.tSec : i > 0 ? f.tSec - frames[i - 1].tSec : 0
    const hit = new Set<string>()
    for (let k = 0; k < f.peopleDensity.length; k++) {
      if (f.peopleDensity[k] >= DENSITY_AMBER) hit.add(`${Math.floor(f.people[2 * k] / CELL_M)},${Math.floor(f.people[2 * k + 1] / CELL_M)}`)
    }
    for (const key of hit) dwell.set(key, (dwell.get(key) ?? 0) + dt)
  })
  const cells = [...dwell]
    .filter(([, sec]) => sec >= HOTSPOT_SEC)
    .map(([key, sec]) => {
      const [cx, cy] = key.split(',').map(Number)
      return { p: { x: (cx + 0.5) * CELL_M, y: (cy + 0.5) * CELL_M }, sec }
    })
    .sort((a, b) => b.sec - a.sec || a.p.x - b.p.x || a.p.y - b.p.y)

  const taken = new Set<number>()
  const out: Hotspot[] = []
  cells.forEach((seed, i) => {
    if (taken.has(i)) return
    const members = cells.flatMap((c, j) => (!taken.has(j) && dist(c.p, seed.p) <= CLUSTER_M ? [{ c, j }] : []))
    let wx = 0
    let wy = 0
    let w = 0
    for (const { c, j } of members) {
      taken.add(j)
      wx += c.p.x * c.sec
      wy += c.p.y * c.sec
      w += c.sec
    }
    out.push({ p: { x: round(wx / w), y: round(wy / w) }, sec: seed.sec })
  })
  return out
}

// ---------------------------------------------------------------- crossings

interface Crossing {
  p: Vec2
  /** Unit direction of the road at the crossing. */
  along: Vec2
  halfWidth: number
  load: number
}

/** Where `a`-`b` crosses `c`-`d`, if it does. */
function intersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): Vec2 | null {
  const r = sub(b, a)
  const s = sub(d, c)
  const den = r.x * s.y - r.y * s.x
  if (den === 0) return null
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den
  const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + r.x * t, y: a.y + r.y * t } : null
}

function peakRoadLoad(result: SimResult): Map<string, number> {
  const peak = new Map<string, number>()
  for (const f of result.frames) for (const [id, v] of Object.entries(f.roadLoad)) if (v > (peak.get(id) ?? 0)) peak.set(id, v)
  return peak
}

/** Busy roads that walking routes cross, busiest first, crossings within 15 m merged. */
function findCrossings(layout: Layout, result: SimResult): Crossing[] {
  const peak = peakRoadLoad(result)
  const busy = layout.roads.segments.filter((s) => (peak.get(s.id) ?? 0) > BUSY_ROAD && s.points.length > 1)
  if (busy.length === 0) return []
  const found: Crossing[] = []
  const routes = walkOrigins(layout, result).map((from) => walkRoute(layout, from))
  for (const route of routes) {
    for (let i = 1; i < route.length; i++) {
      for (const seg of busy) {
        for (let j = 1; j < seg.points.length; j++) {
          const p = intersect(route[i - 1], route[i], seg.points[j - 1], seg.points[j])
          if (!p) continue
          found.push({ p, along: unit(sub(seg.points[j], seg.points[j - 1])), halfWidth: Math.max(seg.lanes, 1) * 1.75 + 0.5, load: peak.get(seg.id) ?? 0 })
        }
      }
    }
  }
  found.sort((a, b) => b.load - a.load || a.p.x - b.p.x || a.p.y - b.p.y)
  const kept: Crossing[] = []
  for (const c of found) if (kept.every((k) => dist(k.p, c.p) > MERGE_CROSSING_M)) kept.push(c)
  return kept
}

/** Four pieces: a line along each kerb on both sides of a 4 m gap. */
function crossingPieces(c: Crossing): Vec2[][] {
  const across = { x: -c.along.y, y: c.along.x }
  const out: Vec2[][] = []
  for (const kerb of [1, -1]) {
    const base = add(c.p, across, kerb * c.halfWidth)
    for (const side of [-1, 1]) out.push([add(base, c.along, side * CROSSING_GAP_M / 2), add(base, c.along, side * (CROSSING_GAP_M / 2 + CROSSING_LEN_M))])
  }
  return out
}

// ---------------------------------------------------------------- barricades

const gatesOf = (layout: Layout): LayoutElement[] => layout.elements.filter((e) => e.kind === 'gate' && e.points.length >= 2)

/** Distance from `p` to a polygon, 0 when inside. */
function distToPolygon(p: Vec2, poly: Vec2[]): number {
  let inside = false
  let best = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
    const ab = sub(b, a)
    const len2 = ab.x * ab.x + ab.y * ab.y
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / len2))
    best = Math.min(best, dist(p, { x: a.x + ab.x * t, y: a.y + ab.y * t }))
  }
  return inside ? 0 : best
}

/** `opts.peakPerMin` (people a minute at the busiest 5 minutes) sizes how many road crossings get barricades. */
export function planBarricades(layout: Layout, result: SimResult, fix?: Fix, opts: { peakPerMin?: number } = {}): PlanBarricade[] {
  const list: Omit<PlanBarricade, 'id'>[] = []

  if (fix?.kind === 'add-barrier') {
    const n = (k: string) => Number(fix.params[k])
    const pts = [{ x: n('ax'), y: n('ay') }, { x: n('bx'), y: n('by') }]
    if (pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) list.push({ points: pts, kind: 'block', reason: fix.description })
  }

  const hotspots = findHotspots(result)

  for (const gate of gatesOf(layout)) {
    if ((gate.role ?? 'both') !== 'both') continue
    const m = mid(gate.points)
    if (!hotspots.some((h) => dist(h.p, m) <= SPLIT_NEAR_M)) continue
    const d = unit(sub(gate.points[gate.points.length - 1], gate.points[0]))
    const across = { x: -d.y, y: d.x }
    list.push({ points: [add(m, across, -SPLIT_HALF_M), add(m, across, SPLIT_HALF_M)], kind: 'split', reason: 'Keeps people coming in apart from people leaving' })
  }

  const queued: Vec2[] = []
  for (const h of hotspots) {
    const target = layout.elements
      .filter((e) => e.kind === 'target' && e.points.length >= 3)
      .map((e) => ({ e, d: distToPolygon(h.p, e.points) }))
      .filter((x) => x.d <= QUEUE_NEAR_M)
      .sort((a, b) => a.d - b.d)[0]
    if (!target) continue
    const route = walkRoute(layout, h.p)
    if (route.length < 2) continue
    const end = route[route.length - 1]
    if (queued.some((q) => dist(q, end) <= QUEUE_LEN_M)) continue
    queued.push(end)
    const start = pointAt(route, Math.max(0, lengthOf(route) - QUEUE_LEN_M))
    const d = unit(sub(end, start))
    if (d.x === 0 && d.y === 0) continue
    const across = { x: -d.y, y: d.x }
    for (const side of [-1, 1]) {
      list.push({
        points: [add(start, across, (side * QUEUE_GAP_M) / 2), add(end, across, (side * QUEUE_GAP_M) / 2)],
        kind: 'queue',
        reason: 'Queue line so people wait in single file instead of pushing at the front',
      })
    }
  }

  const maxCrossings = opts.peakPerMin === undefined ? Infinity : Math.max(1, Math.min(MAX_CROSSINGS, Math.ceil(opts.peakPerMin / PEOPLE_PER_CROSSING)))
  let crossings = 0
  for (const c of findCrossings(layout, result)) {
    if (crossings >= maxCrossings) break
    const pieces = crossingPieces(c)
    if (list.length + pieces.length > MAX_BARRICADES) break
    crossings++
    for (const points of pieces) list.push({ points, kind: 'crossing', reason: 'Brings people to one crossing point where a volunteer stops cars' })
  }

  return list.slice(0, MAX_BARRICADES).map((b, i) => ({ id: `B${i + 1}`, ...b }))
}

// ---------------------------------------------------------------- posts

interface RawPost {
  p: Vec2
  people: number
  duty: string
  /** Gates watched from here that people walk in by. */
  entryGates?: string[]
}

/** Entrance of a lot: the point of the nearest road closest to the lot. */
function lotEntrance(layout: Layout, lot: LayoutElement): Vec2 {
  const c = centroid(lot.points)
  const at = locate(layout.roads, c)
  return at ? pointAt(at.segment.points, at.at) : c
}

/** Volunteers or guards. With a `scenario` each gate, lot and hotspot is sized by the people (or cars) a minute at the
 * busiest 5 minutes, and says which rule of thumb it used; without one they are 2, 1 and 2. */
export function planPosts(layout: Layout, result: SimResult, _signs: PlanSign[], barricades: PlanBarricade[], scenario?: Scenario, safePeople?: number): PlanPost[] {
  const raw: RawPost[] = []
  const peak = scenario ? peakPerMin(scenario) : 0
  const carsPeak = scenario ? peakCarsPerMin(scenario) : 0
  const team = (n: number, max: number) => Math.max(1, Math.min(max, Math.ceil(n)))

  // Gates that any route uses: the way in, and the way out from the target.
  const used = new Set<string>()
  const wayIn = new Set<string>()
  for (const from of walkOrigins(layout, result)) {
    for (const id of gatesAlong(layout, walkRoute(layout, from))) {
      used.add(id)
      wayIn.add(id)
    }
  }
  for (const t of layout.elements.filter((e) => e.kind === 'target' && e.points.length > 0)) {
    for (const id of gatesAlong(layout, exitRoute(layout, centroid(t.points)))) used.add(id)
  }
  // When people switch to free gates (A36) the run says which gates they came in by, not the shortest routes.
  const entries = result.gateEntries
  const cameBy = (id: string) => (entries && entries.people > 0 ? (entries.byGate[id] ?? 0) / entries.people : 0)
  for (const g of gatesOf(layout)) {
    if (cameBy(g.id) < BUSY_GATE_PART) continue
    used.add(g.id)
    wayIn.add(g.id)
  }
  const usedGates = (scenario ? crowdGates(layout, scenario) : gatesOf(layout)).filter((g) => used.has(g.id))
  const usedWidth = usedGates.reduce((sum, g) => sum + gateWidth(g), 0)
  for (const gate of gatesOf(layout)) {
    if (!used.has(gate.id)) continue
    const part = entries ? cameBy(gate.id) : usedWidth > 0 ? gateWidth(gate) / usedWidth : 0
    const flow = scenario && usedWidth > 0 && usedGates.includes(gate) ? peak * part : undefined
    raw.push({
      p: mid(gate.points),
      ...(usedGates.includes(gate) && wayIn.has(gate.id) && { entryGates: [gate.id] }),
      people: flow === undefined ? 2 : team(flow / PEOPLE_PER_GATE_VOLUNTEER, 8),
      duty:
        'Keep the gate clear; stop entry if people stand still inside' +
        (flow === undefined ? '' : ` (about ${Math.round(flow)} people a minute at the peak; one person per ${PEOPLE_PER_GATE_VOLUNTEER} a minute is our rule of thumb)`),
    })
  }

  // Lot entrances.
  const usedLotList = usedLots(layout, result)
  const lots = usedLotList.map((l) => l.e)
  const allCars = usedLotList.reduce((sum, l) => sum + l.cars, 0)
  for (const lot of lots) {
    const flow = scenario && allCars > 0 ? (carsPeak * (usedLotList.find((l) => l.e.id === lot.id)?.cars ?? 0)) / allCars : undefined
    const next = lots.filter((o) => o.id !== lot.id).sort((a, b) => dist(centroid(a.points), centroid(lot.points)) - dist(centroid(b.points), centroid(lot.points)))[0]
    raw.push({
      p: lotEntrance(layout, lot),
      people: flow === undefined ? 1 : team(flow / CARS_PER_LOT_VOLUNTEER, 3),
      duty:
        `Direct cars; when full, close it and ${next ? `send cars to ${parkingLabel(layout, next)}` : 'turn cars away politely'}` +
        (flow === undefined ? '' : ` (about ${Math.max(1, Math.round(flow))} cars a minute at the peak; one person per ${CARS_PER_LOT_VOLUNTEER} a minute is our rule of thumb)`),
    })
  }

  // Road crossings that have barricades.
  const crossingBarricades = barricades.filter((b) => b.kind === 'crossing')
  for (const c of findCrossings(layout, result)) {
    if (crossingBarricades.some((b) => b.points.some((p) => dist(p, c.p) <= CROSSING_GAP_M / 2 + CROSSING_LEN_M + c.halfWidth + 1))) {
      raw.push({ p: c.p, people: 2, duty: CROSSING_DUTY })
    }
  }

  // The worst hotspots that nobody stands near yet.
  let extra = 0
  for (const h of findHotspots(result)) {
    if (extra >= HOTSPOT_POSTS) break
    if (raw.some((r) => dist(r.p, h.p) <= COVERED_M)) continue
    raw.push({
      p: h.p,
      people: scenario ? team(peak / PEOPLE_PER_HOTSPOT_VOLUNTEER, 3) : 2,
      duty: 'Keep people moving; if it gets packed, tell the gate to pause entry',
    })
    extra++
  }

  // Merge posts within 10 m and add up their people.
  const merged: RawPost[] = []
  for (const r of raw) {
    const near = merged.find((m) => dist(m.p, r.p) <= MERGE_POST_M)
    if (near) {
      near.people += r.people
      if (r.entryGates) near.entryGates = [...(near.entryGates ?? []), ...r.entryGates]
      if (!near.duty.includes(r.duty)) near.duty = `${near.duty}. ${r.duty}`
    } else merged.push({ ...r, p: { x: round(r.p.x), y: round(r.p.y) } })
  }
  const shareThrough = gateShares(layout, result)
  return merged.map(({ entryGates, ...m }, i) => {
    const stopEntry = scenario && safePeople && entryGates ? stopEntryChecks(scenario, safePeople, shareThrough(entryGates)) : []
    return { id: `V${i + 1}`, ...m, ...(stopEntry.length > 0 && { stopEntry }) }
  })
}

/** How much of the crowd walks in through any of some gates, from the routes people take (A30). Walkers are
 * spread over the start points by their shares (A35), as the engine spreads them. People from vehicles count only when every
 * lot and drop-off leads through: a count that leaves them out closes the gate early, never late. */
function gateShares(layout: Layout, result: SimResult): (gates: string[]) => GateShare {
  const pointsOf = (kind: LayoutElement['kind']) => layout.elements.filter((e) => e.kind === kind && e.points.length > 0).map((e) => e.points[0])
  const gatesFrom = (from: Vec2) => gatesAlong(layout, walkRoute(layout, from))
  const entries = result.gateEntries
  // People switch to free gates (A36): the part of everyone who got in that came by these gates in the run. People who were set
  // down inside, past the gates, are in the whole but in no gate's part, so again a gate closes early rather than late.
  if (entries && entries.people > 0) {
    return (gates) => {
      const part = Math.min(1, gates.reduce((sum, id) => sum + (entries.byGate[id] ?? 0), 0) / entries.people)
      return { onFoot: part, byVehicle: part }
    }
  }
  const shares = spawnShares(layout)
  const onFoot = layout.elements.filter((e) => e.kind === 'spawn' && e.points.length > 0).map((e) => ({ route: gatesFrom(e.points[0]), part: shares.get(e.id) ?? 0 }))
  const byVehicle = [...usedLots(layout, result).map((l) => centroid(l.e.points)), ...pointsOf('dropoff')].map(gatesFrom)
  return (gates) => {
    const through = (route: string[]) => route.some((id) => gates.includes(id))
    return {
      onFoot: onFoot.filter((p) => through(p.route)).reduce((sum, p) => sum + p.part, 0),
      byVehicle: byVehicle.length > 0 && byVehicle.every(through) ? 1 : 0,
    }
  }
}


// ---------------------------------------------------------------- check

const CHECK = { ...DEFAULT_SIM_OPTIONS, fast: true }

/**
 * Runs the simulator once without the barricades and once with each kind of them as walls, and drops any kind
 * whose run is worse. The ones that stay say what the run showed. A barricade a Fix it already checked
 * (`block`) is left alone. A few fast runs, so call it in a worker.
 */
export function verifyBarricades(layout: Layout, scenario: Scenario, barricades: PlanBarricade[]): PlanBarricade[] {
  const kinds = [...new Set(barricades.filter((b) => b.kind !== 'block').map((b) => b.kind))]
  if (kinds.length === 0) return barricades
  const base = runSimulation(layout, scenario, CHECK).metrics
  const keep = new Map<string, string>()
  for (const kind of kinds) {
    const walls: LayoutElement[] = barricades.filter((b) => b.kind === kind).map((b) => ({ id: `check-${b.id}`, kind: 'barrier', points: b.points }))
    const m = runSimulation({ ...layout, elements: [...layout.elements, ...walls] }, scenario, CHECK).metrics
    if (score(m) <= score(base) * (1 + CHECK_TOLERANCE)) {
      const minutes = (n: number) => `${Math.round(n)} minute${Math.round(n) === 1 ? '' : 's'}`
      keep.set(
        kind,
        base.minutesAboveDanger > 0 || m.minutesAboveDanger > 0
          ? ` Checked in the simulator: with these in place the crowd spends ${minutes(m.minutesAboveDanger)} at crush risk, against ${minutes(base.minutesAboveDanger)} without.`
          : ` Checked in the simulator: with these in place the busiest spot reaches ${m.peakDensity.toFixed(1)} people per m², against ${base.peakDensity.toFixed(1)} without.`,
      )
    }
  }
  return barricades
    .filter((b) => b.kind === 'block' || keep.has(b.kind))
    .map((b, i) => ({ ...b, id: `B${i + 1}`, reason: b.kind === 'block' ? b.reason : b.reason + keep.get(b.kind) }))
}
