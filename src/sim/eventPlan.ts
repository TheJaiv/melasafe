import { DENSITY_AMBER, DENSITY_DANGER, type EventPlan, type Fix, type Layout, type PlanLot, type PlanTimeItem, type RunRange, type Scenario, type SimResult, type Vec2 } from '../shared/types'
import { planBarricades, planPosts } from './barricades'
import { arrivalTimes } from './crowd'
import { expectedPeople } from './safeLimit'
import { centroid, dist, parkingLabel, planSigns } from './signs'
import { TWO_WHEELER_PEOPLE } from './traffic'

// Turns a full run into the plan the app shows and prints. Plain JSON: no typed
// arrays and no frames, so it can go to /api/advise as it is.

const JAM_TIGHT_M = 200
const PEAK_WINDOW_MIN = 5
const minutes = (sec: number) => Math.round((sec / 60) * 10) / 10

export interface EventPlanOptions {
  /** From A14's worker call; null until that finishes. */
  safeLimit?: number | null
  fix?: Fix
  /** From `simulateRange` (A22); put on the plan as `range`. */
  range?: RunRange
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
  const signs = planSigns(layout, result)
  const barricades = planBarricades(layout, result, opts.fix)
  const posts = planPosts(layout, result, signs, barricades)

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
  }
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

/** The 5 minutes with the most arrivals, as { from, people }. */
function busiestArrivals(scenario: Scenario): { from: number; people: number } | null {
  const bucket = new Map<number, number>()
  const add = (times: Float64Array, each: number) => times.forEach((t) => bucket.set(Math.floor(t / 60), (bucket.get(Math.floor(t / 60)) ?? 0) + each))
  add(arrivalTimes(scenario, scenario.walkers, true), 1)
  add(arrivalTimes(scenario, scenario.cars), scenario.peoplePerCar)
  add(arrivalTimes(scenario, scenario.twoWheelers), TWO_WHEELER_PEOPLE)
  if (bucket.size === 0) return null
  const first = Math.min(...bucket.keys())
  const last = Math.max(...bucket.keys())
  let best: { from: number; people: number } | null = null
  for (let from = first; from <= Math.max(first, last - PEAK_WINDOW_MIN + 1); from++) {
    let people = 0
    for (let m = from; m < from + PEAK_WINDOW_MIN; m++) people += bucket.get(m) ?? 0
    if (!best || people > best.people) best = { from, people }
  }
  return best && best.people > 0 ? best : null
}

/** What the organiser would call the place at `p`: the nearest labelled gate, target or stall. */
function nameNear(layout: Layout, p: Vec2): string {
  let best = { name: 'the busiest spot', d: Infinity }
  for (const e of layout.elements) {
    if (!['gate', 'target', 'stall', 'parking', 'dropoff'].includes(e.kind) || e.points.length === 0) continue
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

function planTimeline(layout: Layout, scenario: Scenario, result: SimResult, parking: PlanLot[]): PlanTimeItem[] {
  const items: PlanTimeItem[] = []

  if (scenario.mode !== 'exit-all') {
    const peak = busiestArrivals(scenario)
    if (peak) {
      items.push({
        atMin: peak.from,
        untilMin: peak.from + PEAK_WINDOW_MIN,
        text: `Busiest arrivals: about ${Math.round(peak.people).toLocaleString('en-IN')} people in 5 minutes. Have every volunteer in place before this`,
      })
    }
  }

  parking.forEach((lot, i) => {
    if (lot.fullAtMin === undefined) return
    const next = parking[i + 1]
    items.push({ atMin: lot.fullAtMin, text: next ? `${lot.label} full: send cars to ${next.label}` : `${lot.label} full: no parking left, turn cars away` })
  })

  const danger = crowdWindow(result, DENSITY_DANGER)
  const window = danger ?? crowdWindow(result, DENSITY_AMBER)
  if (window) {
    const near = nameNear(layout, window.at)
    items.push({
      atMin: window.from,
      ...(window.to > window.from && { untilMin: window.to }),
      text: danger ? `Crush risk near ${near}: pause entry and let people in in batches` : `Crowded near ${near}: keep people moving and watch the gate`,
    })
  }

  if (Number.isFinite(result.metrics.timeToClearMin)) {
    items.push({ atMin: Math.round(result.metrics.timeToClearMin * 10) / 10, text: scenario.mode === 'exit-all' ? 'Everyone is out' : 'Everyone is in' })
  }

  return items.sort((a, b) => a.atMin - b.atMin)
}
