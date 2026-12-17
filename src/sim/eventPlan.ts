import { DENSITY_AMBER, DENSITY_DANGER, type EventPlan, type Fix, type LadderStep, type Layout, type LayoutElement, type PlanLot, type PlanTimeItem, type RunRange, type Scenario, type SimResult, type Vec2 } from '../shared/types'
import { planBarricades, planPosts, verifyBarricades } from './barricades'
import { busiestArrivals, busiestBothWays, crowdGates, gateWidth, GATE_PEOPLE_PER_MIN_PER_M, PEAK_WINDOW_MIN, peakPerMin } from './flow'
import { expectedPeople } from './safeLimit'
import { centroid, dist, parkingLabel, planSigns } from './signs'

// Turns a full run into the plan the app shows and prints. Plain JSON: no typed
// arrays and no frames, so it can go to /api/advise as it is.

const JAM_TIGHT_M = 200
const minutes = (sec: number) => Math.round((sec / 60) * 10) / 10

export interface EventPlanOptions {
  /** From A14's worker call; null until that finishes. */
  safeLimit?: number | null
  fix?: Fix
  /** From `simulateRange` (A22); put on the plan as `range`. */
  range?: RunRange
  /** From `safeLimit(...).range` (A28); put on the plan as `safeLimitRange`. */
  safeLimitRange?: { low: number; high: number }
  /** From `startLadder` (A29); put on the plan as `ladder`. */
  ladder?: LadderStep[]
  /** Run the simulator on the barricades and drop any that make things worse (A28). Takes a few fast runs, so do it in a worker. */
  verifyBarricades?: boolean
}

export function buildEventPlan(layout: Layout, scenario: Scenario, result: SimResult, opts: EventPlanOptions = {}): EventPlan {
  const { metrics } = result
  const overflowCars = result.overflowCars ?? 0
  const verdict: EventPlan['verdict'] =
    metrics.minutesAboveDanger >= 1
      ? 'unsafe'
      : metrics.peakDensity >= DENSITY_AMBER || overflowCars > 0 || metrics.maxJamLengthM >= JAM_TIGHT_M
        ? 'tight'
        : 'safe'

  const parking = planLots(layout, result)
  const signs = planSigns(layout, result, { people: expectedPeople(scenario) })
  const planned = planBarricades(layout, result, opts.fix, { peakPerMin: peakPerMin(scenario) })
  const barricades = opts.verifyBarricades ? verifyBarricades(layout, scenario, planned) : planned
  // The stop-entry numbers count from the low end of the safe range, the careful one (A30).
  const safePeople = opts.safeLimitRange?.low ?? opts.safeLimit ?? undefined
  const posts = planPosts(layout, result, signs, barricades, scenario, safePeople)

  return {
    verdict,
    expectedPeople: expectedPeople(scenario),
    safeLimit: opts.safeLimit ?? null,
    parking,
    overflowCars,
    signs,
    barricades,
    posts,
    timeline: planTimeline(layout, scenario, result, parking),
    ...(opts.range && { range: opts.range }),
    ...(opts.safeLimitRange && { safeLimitRange: opts.safeLimitRange }),
    ...(opts.ladder && { ladder: opts.ladder }),
    ...limitBecause(layout, scenario, result, parking),
  }
}

// ---------------------------------------------------------------- what sets the limit

const round1 = (n: number) => Math.round(n * 10) / 10
const perMin = (n: number) => Math.max(1, Math.round(n))

/** "Parking: 2 lots hold 70 cars, 152 come, 82 find no space" (A33). */
export function parkingCause(parking: PlanLot[], overflowCars: number): string {
  const n = (v: number) => Math.round(v).toLocaleString('en-IN')
  if (parking.length === 0) return `Parking: none is marked, and ${n(overflowCars)} cars find no space`
  const capacity = parking.reduce((sum, l) => sum + l.capacity, 0)
  const parked = parking.reduce((sum, l) => sum + l.carsParked, 0)
  const lots = parking.length === 1 ? '1 lot holds' : `${parking.length} lots hold`
  return `Parking: ${lots} ${n(capacity)} cars, ${n(parked + overflowCars)} come, ${n(overflowCars)} find no space`
}

/** One plain line on what limits the crowd, with its two numbers: the busiest minutes against the gate or
 * counter that is tightest. Rates that are assumptions say so. Nothing when nobody arrives. When the crowd is fine
 * but cars overflow, the parking is the cause and the crowd's line becomes `crowdNote` (A33). "Nothing is short here" is only
 * for a crowd that is fine (A39). For one that is not, a gate people also leave by is set against both directions. */
function limitBecause(layout: Layout, scenario: Scenario, result: SimResult, parking: PlanLot[]): { limitBecause?: string; crowdNote?: string } {
  const peak = busiestArrivals(scenario)
  if (!peak) return {}
  const demand = peak.people / PEAK_WINDOW_MIN
  // Everyone-leaves runs never say "arriving" (A33).
  const coming = scenario.mode === 'exit-all' ? 'leaving' : 'arriving'
  const density = result.metrics.peakDensity
  const crowdFine = result.metrics.minutesAboveDanger < 1 && density < DENSITY_AMBER
  const options: { ratio: number; text: string }[] = []

  for (const t of layout.elements) {
    if (t.kind !== 'target' || !t.throughputPerMin || t.throughputPerMin <= 0) continue
    options.push({
      ratio: demand / t.throughputPerMin,
      text: `At the peak about ${perMin(demand)} people a minute reach ${t.label ?? 'the event area'}, which lets in ${t.throughputPerMin} a minute (our assumption)`,
    })
  }

  const gates = crowdGates(layout, scenario)
  const width = gates.reduce((sum, g) => sum + gateWidth(g), 0)
  if (width > 0) {
    // A gate with `throughputPerMin` (checks or volunteers metering it, A23) lets in no more than that, however wide it is.
    const full = (g: (typeof gates)[number]) => gateWidth(g) * GATE_PEOPLE_PER_MIN_PER_M
    const metered = (g: (typeof gates)[number]) => g.throughputPerMin !== undefined && g.throughputPerMin > 0 && g.throughputPerMin < full(g)
    const capacity = gates.reduce((sum, g) => sum + (metered(g) ? g.throughputPerMin! : full(g)), 0)
    const widest = gates.length === 1 ? gates[0] : undefined
    const anyMetered = gates.some(metered)
    const targets = layout.elements.filter((e) => e.kind === 'target')
    const served = targets.reduce((sum, t) => sum + (t.throughputPerMin || Infinity), 0)
    const both = !crowdFine && leaveBy(layout, scenario, gates) ? busiestBothWays(scenario, served) : null
    const against = both
      ? `against ${perMin(both.arriving) + perMin(both.leaving)} at the peak: ${perMin(both.arriving)} arriving and ${perMin(both.leaving)} leaving the same way`
      : `against ${perMin(demand)} ${coming} at the peak`
    options.push({
      ratio: (both ? both.arriving + both.leaving : demand) / capacity,
      text: anyMetered
        ? widest
          ? `${widest.label ?? 'The gate'} lets in about ${perMin(capacity)} people a minute (checked or metered, our assumption), ${against}`
          : `The ${gates.length} gates let in about ${perMin(capacity)} people a minute in all (checked or metered, our assumption), ${against}`
        : widest
          ? `${widest.label ?? 'The gate'} is ${round1(width)} m wide: about ${perMin(capacity)} people a minute (the Green Guide rate), ${against}`
          : `The ${gates.length} gates are ${round1(width)} m wide in all: about ${perMin(capacity)} people a minute (the Green Guide rate), ${against}`,
    })
  }

  options.sort((a, b) => b.ratio - a.ratio)
  const worst = options[0]
  if (worst && worst.ratio >= 1) return { limitBecause: worst.text }
  const where = nameNear(layout, result.metrics.peakDensityAt)
  const spot = `busiest spot, ${where}, reaches ${round1(density)} people per m² (crush risk starts at ${DENSITY_DANGER}).`
  const crowd = !worst
    ? `The ${spot}`
    : crowdFine
      ? `Nothing is short here: ${worst.text.charAt(0).toLowerCase()}${worst.text.slice(1)}. The ${spot}`
      : `${worst.text}. That looks like enough, but in the simulation the ${spot}`
  const overflow = result.overflowCars ?? 0
  if (overflow > 0 && crowdFine) return { limitBecause: parkingCause(parking, overflow), crowdNote: crowd }
  return { limitBecause: crowd }
}

/** True when people who are done inside can only go back out through the gates they came in by: a place with walls round it, no
 * exit of its own, and no `capacity` (in a place with one, people stay to the end). */
function leaveBy(layout: Layout, scenario: Scenario, gates: LayoutElement[]): boolean {
  if (scenario.mode === 'exit-all' || gates.some((g) => g.role === 'entry')) return false
  if (layout.elements.some((e) => e.kind === 'gate' && e.role === 'exit')) return false
  return layout.elements.some((e) => e.kind === 'target' && e.walled && e.capacity === undefined)
}

// ---------------------------------------------------------------- parking

/** Lots in fill order: lots that got cars first, those that filled earliest before those that never filled,
 * then the busier, then the nearer to the target. A lot's name is the same as on its banners (signs.ts). */
function planLots(layout: Layout, result: SimResult): PlanLot[] {
  const target = layout.elements.filter((e) => e.kind === 'target' && e.points.length > 0).map((e) => centroid(e.points))
  const away = (p: Vec2) => (target.length === 0 ? 0 : Math.min(...target.map((t) => dist(t, p))))
  const lots = (result.lots ?? []).flatMap((report, index) => {
    const e = layout.elements.find((x) => x.id === report.lotId && x.kind === 'parking')
    return e ? [{ e, report, index, away: e.points.length > 0 ? away(centroid(e.points)) : 0 }] : []
  })
  lots.sort((a, b) => {
    const used = Number(b.report.carsParked > 0) - Number(a.report.carsParked > 0)
    if (used) return used
    const fa = a.report.fullAtSec ?? Infinity
    const fb = b.report.fullAtSec ?? Infinity
    if (fa !== fb) return fa < fb ? -1 : 1
    return b.report.carsParked - a.report.carsParked || a.away - b.away || a.index - b.index
  })
  return lots.map(({ e, report }, i) => ({
    lotId: e.id,
    label: parkingLabel(layout, e),
    capacity: e.capacity ?? 0,
    carsParked: report.carsParked,
    ...(report.fullAtSec !== undefined && { fullAtMin: minutes(report.fullAtSec) }),
    fillOrder: i + 1,
  }))
}

// ---------------------------------------------------------------- timeline

/** What the organiser would call the place at `p`: the nearest labelled gate, target or stall. */
export function nameNear(layout: Layout, p: Vec2): string {
  let best = { name: 'the busiest spot', d: Infinity }
  for (const e of layout.elements) {
    if (!['gate', 'target', 'stall', 'parking', 'dropoff'].includes(e.kind) || e.points.length === 0) continue
    // The map's buildings and a place's outline walls (B30, B37) are not names an organiser would use (B36).
    if (e.id.startsWith('mask-building-') || e.id.startsWith('mask-outline-')) continue
    const d = e.points.length === 1 ? dist(e.points[0], p) : Math.min(dist(centroid(e.points), p), ...e.points.map((q) => dist(q, p)))
    const name = e.label ?? (e.kind === 'gate' ? 'the gate' : e.kind === 'target' ? 'the event area' : undefined)
    if (name && d < best.d) best = { name, d }
  }
  return best.name
}

/** First and last minute any person is at or above `limit`, and where the worst of it is. */
function crowdWindow(result: SimResult, limit: number): { from: number; to: number; at: Vec2 } | null {
  let from = Infinity
  let to = -Infinity
  let worst = { d: 0, at: { x: 0, y: 0 } }
  for (const f of result.frames) {
    let hit = false
    for (let k = 0; k < f.peopleDensity.length; k++) {
      const d = f.peopleDensity[k]
      if (d < limit) continue
      hit = true
      if (d > worst.d) worst = { d, at: { x: f.people[2 * k], y: f.people[2 * k + 1] } }
    }
    if (hit) {
      from = Math.min(from, f.tSec)
      to = Math.max(to, f.tSec)
    }
  }
  return Number.isFinite(from) ? { from: minutes(from), to: minutes(to), at: worst.at } : null
}

/** Volunteers are in place this long before the first people arrive, or before the event starts if that is earlier (A41). */
const IN_PLACE_EARLY_MIN = 30
const IN_PLACE = 'Every volunteer in their place'

export function planTimeline(layout: Layout, scenario: Scenario, result: SimResult, parking: PlanLot[]): PlanTimeItem[] {
  // The volunteer cards, the visitor page and "Do first" all take the start of the shift from this line.
  const items: PlanTimeItem[] = [{ atMin: Math.min(0, scenario.arrivalStartMin) - IN_PLACE_EARLY_MIN, text: IN_PLACE }]
  const danger = crowdWindow(result, DENSITY_DANGER)
  const window = danger ?? crowdWindow(result, DENSITY_AMBER)

  if (scenario.mode !== 'exit-all') {
    const peak = busiestArrivals(scenario)
    if (peak) {
      items.push({
        atMin: peak.from,
        untilMin: peak.from + PEAK_WINDOW_MIN,
        text: `Busiest arrivals: about ${Math.round(peak.people).toLocaleString('en-IN')} people in 5 minutes`,
      })
    }
  }

  parking.forEach((lot, i) => {
    if (lot.fullAtMin === undefined) return
    const next = parking[i + 1]
    items.push({ atMin: lot.fullAtMin, text: next ? `${lot.label} full: send cars to ${next.label}` : `${lot.label} full: no parking left, turn cars away` })
  })

  if (window) {
    const near = nameNear(layout, window.at)
    items.push({
      atMin: window.from,
      ...(window.to > window.from && { untilMin: window.to }),
      text: `${danger ? `Crush risk near ${near}: pause entry and let people in in batches` : `Crowded near ${near}: keep people moving and watch the gate`}`,
    })
  }

  for (const f of result.full ?? []) {
    items.push({ atMin: f.atMin, text: `${f.label ?? 'The place'} full at ${f.capacity.toLocaleString('en-IN')} people: shut the gates and turn people back on the approach roads` })
  }
  // A full place leaves people outside, so nobody can say everyone is in (A37).
  if (Number.isFinite(result.metrics.timeToClearMin) && !result.full?.some((f) => f.outside > 0)) {
    items.push({ atMin: Math.round(result.metrics.timeToClearMin * 10) / 10, text: scenario.mode === 'exit-all' ? 'Everyone is out' : 'Everyone is in' })
  }

  return items.sort((a, b) => a.atMin - b.atMin)
}
