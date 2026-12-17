import { DENSITY_AMBER, DENSITY_DANGER, type EventPlan, type Layout, type PlanPost, type Scenario, type SimResult, type Vec2 } from '../shared/types'
import { CROSSING_DUTY } from './barricades'
import { nameNear } from './eventPlan'
import { crowdGates } from './flow'
import { centroid, dist, parkingLabel } from './signs'

// What the people who come need to know (A43), read from the run the organiser already did: when it is crowded, which way in, where
// to park, where to go if lost. No new simulation. Times are minutes from the start of the run, never sentences, so the visitor page
// can say them in Hindi or English.

/** Minutes each entry of `levels` covers. */
export const LEVEL_MIN = 10
/** A quiet time ends this long before the crowd, so whoever comes at its end is not walking into it. Our assumption. */
const QUIET_GAP_MIN = 20
/** A few people pressed together for seconds are not a crowd: the same minute as the verdict's. */
const CROWDED_SEC = 60
/** People this close to a gate are at it; a post with a crowd this close is no place to wait. */
const NEAR_M = 15

/** 0 comfortable, 1 crowded (3 people per m² for a minute or more, or inside the busy window), 2 crush risk (5, even for a moment).
 * Taken at the worst spot anywhere, as the busy window is, so the two never disagree. */
export type CrowdLevel = 0 | 1 | 2

export interface MinuteSpan {
  fromMin: number
  toMin: number
}

export interface VisitorPlace {
  /** The organiser's own label, or '' when there is none. */
  name: string
  at: Vec2
}

export interface VisitorWayIn extends VisitorPlace {
  /** Part of the people who go in by it, 0 to 1. Absent when the run does not say: more than one way in, and people did not pick the freer one. */
  share?: number
  /** The 10 minutes with the most people near it. Absent when nobody came near. */
  busiest?: MinuteSpan
}

export interface VisitorParking extends VisitorPlace {
  capacity: number
  /** Absent: it does not fill. */
  fullAtMin?: number
}

export interface VisitorPost extends VisitorPlace {
  /** "V1", as on the organiser's plan and the volunteer cards. */
  id: string
  /** The planner's words; `dutyInHindi` knows them. */
  duty: string
}

export interface VisitorSummary {
  /** The run's last minute. Past it nothing is known. */
  endMin: number
  levels: CrowdLevel[]
  /** The same window as on the result page. Absent: it never gets crowded for long. */
  busy?: MinuteSpan & { crush: boolean }
  /** Nobody is crowded anywhere, and nobody will be for another 20 minutes. Empty when there is no such time. */
  quiet: MinuteSpan[]
  /** The place lets nobody else in from here on. */
  fullAtMin?: number
  waysIn: VisitorWayIn[]
  parking: VisitorParking[]
  /** Cars that find no space in any parking. */
  carsWithoutSpace: number
  posts: VisitorPost[]
  /** When the volunteers are there, as on their cards. */
  postsTime?: MinuteSpan
  /** Id of the post to meet at. */
  meetAt?: string
}

/** Null for a run without frames: a demo's saved result (B46) has none until its live run is done, and no crowd must never read as
 * "comfortable". */
export function visitorSummary(layout: Layout, scenario: Scenario, result: SimResult, plan: EventPlan): VisitorSummary | null {
  const { frames } = result
  if (frames.length === 0) return null
  const endMin = Math.round(frames[frames.length - 1].tSec / 60)
  const slots = Math.max(1, Math.ceil(endMin / LEVEL_MIN))
  const slotOf = (tSec: number) => Math.min(slots - 1, Math.floor(tSec / 60 / LEVEL_MIN))
  const spanOf = (slot: number): MinuteSpan => ({ fromMin: slot * LEVEL_MIN, toMin: Math.min(endMin, (slot + 1) * LEVEL_MIN) })

  const ways = waysIn(layout, scenario, result)
  const near = ways.map(() => new Float64Array(slots))
  const crowded = new Set<string>()
  const amberSec = new Float64Array(slots)
  const danger = new Uint8Array(slots)
  const frameSec = frames.length > 1 ? frames[1].tSec - frames[0].tSec : 0
  for (const f of frames) {
    const slot = slotOf(f.tSec)
    let amber = false
    for (let k = 0; k < f.peopleDensity.length; k++) {
      const p = { x: f.people[2 * k], y: f.people[2 * k + 1] }
      ways.forEach((w, i) => {
        if (dist(w.at, p) <= NEAR_M) near[i][slot]++
      })
      const density = f.peopleDensity[k]
      if (density < DENSITY_AMBER) continue
      amber = true
      if (density >= DENSITY_DANGER) danger[slot] = 1
      for (const post of plan.posts) if (!crowded.has(post.id) && dist(post.p, p) <= NEAR_M) crowded.add(post.id)
    }
    if (amber) amberSec[slot] += frameSec
  }

  // The result page reads its window from the same line of the timeline (`crushWindow`).
  const window = plan.timeline.find((t) => t.untilMin !== undefined && /crush|crowded/i.test(t.text))
  const inWindow = (slot: number) => !!window && window.atMin < (slot + 1) * LEVEL_MIN && window.untilMin! > slot * LEVEL_MIN
  const levels = Array.from(danger, (hit, slot): CrowdLevel => (hit ? 2 : amberSec[slot] >= CROWDED_SEC || inWindow(slot) ? 1 : 0))
  const full = result.full?.[0]?.atMin
  const times = plan.timeline.flatMap((t) => [t.atMin, t.untilMin ?? t.atMin])
  // As on the volunteer cards (A41): volunteers stay at least while people are still arriving.
  if (times.length > 0 && scenario.mode !== 'exit-all') times.push(scenario.arrivalEndMin)
  const meet = meetingPost(plan.posts, crowded, busiestWay(ways, near))
  return {
    endMin,
    levels,
    ...(window && { busy: { fromMin: Math.round(window.atMin), toMin: Math.round(window.untilMin!), crush: /crush/i.test(window.text) } }),
    quiet: quietTimes(levels, endMin, full),
    ...(full !== undefined && { fullAtMin: Math.round(full) }),
    waysIn: ways.map((w, i) => {
      const most = Math.max(...near[i])
      return { ...w, ...(most > 0 && { busiest: spanOf(near[i].indexOf(most)) }) }
    }),
    parking: plan.parking.flatMap((lot) => {
      const e = layout.elements.find((x) => x.id === lot.lotId)
      if (!e) return []
      return [{ name: parkingLabel(layout, e), at: centroid(e.points), capacity: lot.capacity, ...(lot.fullAtMin !== undefined && { fullAtMin: Math.round(lot.fullAtMin) }) }]
    }),
    carsWithoutSpace: plan.overflowCars,
    posts: plan.posts.map((v) => ({ id: v.id, name: nameNear(layout, v.p), at: v.p, duty: v.duty.replace(/ \(about [^)]*\)/g, '') })),
    ...(times.length > 0 && { postsTime: { fromMin: Math.round(Math.min(...times)), toMin: Math.round(Math.max(...times)) } }),
    ...(meet && { meetAt: meet.id }),
  }
}

/** The gates people go in by, or with no gate, the points where they arrive. */
function waysIn(layout: Layout, scenario: Scenario, result: SimResult): VisitorWayIn[] {
  const gates = crowdGates(layout, scenario)
  if (gates.length === 0) {
    return layout.elements.filter((e) => e.kind === 'spawn' && e.points.length > 0).map((e) => ({ name: e.label ?? '', at: e.points[0] }))
  }
  // Someone who steps back through a gate is counted twice, so the parts are of all the steps in, not of the people.
  const byGate = result.gateEntries?.byGate ?? {}
  const all = gates.reduce((sum, g) => sum + (byGate[g.id] ?? 0), 0)
  return gates.map((g) => ({
    name: g.label ?? '',
    at: centroid(g.points),
    ...(gates.length === 1 ? { share: 1 } : all > 0 && { share: Math.round(((byGate[g.id] ?? 0) / all) * 100) / 100 }),
  }))
}

/** The way in most people use; where the run does not say, the one with the most people near it. */
function busiestWay(ways: VisitorWayIn[], near: Float64Array[]): Vec2 | undefined {
  const total = near.map((n) => n.reduce((a, b) => a + b, 0))
  const order = ways.map((_, i) => i).sort((a, b) => (ways[b].share ?? 0) - (ways[a].share ?? 0) || total[b] - total[a])
  return ways[order[0]]?.at
}

/** Before the first crowd and after the last one. Once a place is full there is no point in coming later. */
function quietTimes(levels: CrowdLevel[], endMin: number, fullAtMin?: number): MinuteSpan[] {
  const first = levels.findIndex((l) => l > 0)
  if (first < 0) return [{ fromMin: 0, toMin: fullAtMin === undefined ? endMin : Math.round(fullAtMin) }]
  const last = levels.findLastIndex((l) => l > 0)
  const before = { fromMin: 0, toMin: first * LEVEL_MIN - QUIET_GAP_MIN }
  const after = { fromMin: (last + 1) * LEVEL_MIN, toMin: endMin }
  return [before, ...(fullAtMin === undefined ? [after] : [])].filter((s) => s.toMin - s.fromMin >= LEVEL_MIN)
}

/** The post nearest the busiest way in where the crowd never packs and no cars drive: people who are lost wait there. With none like
 * that, the nearest one that is at least not in the crowd, then the nearest. */
function meetingPost(posts: PlanPost[], crowded: Set<string>, way: Vec2 | undefined): PlanPost | undefined {
  if (!way) return posts[0]
  const rank = (v: PlanPost) => (crowded.has(v.id) ? 2 : v.duty.includes(CROSSING_DUTY) ? 1 : 0)
  return [...posts].sort((a, b) => rank(a) - rank(b) || dist(a.p, way) - dist(b.p, way))[0]
}
