import type { Layout, RoadNetwork, RoadSegment, SimResult, Vec2 } from '../shared/types'
import { FREE_SPEED, SLOW_LOAD, SLOW_SPEED } from './traffic'

// The one number everyone understands: how long an ambulance takes to reach the
// venue at the worst moment. It is sent at the minute the roads near the venue
// are fullest, and drives at the speed each road allows at that minute.

/** Roads within this many metres of the venue count as "near" when looking for the busiest minute. */
export const NEAR_VENUE_M = 300

const KIND_RANK: Record<RoadSegment['kind'], number> = { primary: 5, secondary: 4, tertiary: 3, residential: 2, service: 1, other: 0 }

export interface AmbulanceOptions {
  /** Segment ids a car cannot use at all. */
  closed?: ReadonlySet<string>
  /** Segment ids kept clear for the ambulance: free speed whatever the load (A26). */
  emergency?: ReadonlySet<string>
}

type Ambulance = NonNullable<SimResult['ambulance']>

/** Where the ambulance is going: the middle of the target(s), else the middle of the walk area. */
export function venueCentre(layout: Layout): Vec2 {
  const pts = layout.elements.filter((e) => e.kind === 'target').flatMap((e) => e.points)
  if (pts.length > 0) return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length }
  const { min, max } = layout.walkArea
  return { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2 }
}

/** How far `p` is from the nearest point of a polyline. */
function distanceToLine(p: Vec2, pts: Vec2[]): number {
  let best = Infinity
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const dx = pts[i].x - a.x
    const dy = pts[i].y - a.y
    const len2 = dx * dx + dy * dy
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return best
}

/** Ids of the roads near the venue. */
export function roadsNearVenue(layout: Layout): Set<string> {
  const centre = venueCentre(layout)
  return new Set(layout.roads.segments.filter((s) => distanceToLine(centre, s.points) <= NEAR_VENUE_M).map((s) => s.id))
}

const lengthOf = (s: RoadSegment) => s.points.reduce((sum, p, i) => (i === 0 ? 0 : sum + Math.hypot(p.x - s.points[i - 1].x, p.y - s.points[i - 1].y)), 0)

/** The edge node on the biggest road (most lanes breaks a tie, then the first in the list). */
function startNode(roads: RoadNetwork): string | null {
  let best: { id: string; rank: number; lanes: number } | null = null
  for (const n of roads.nodes) {
    if (!n.edge) continue
    for (const s of roads.segments) {
      if (s.from !== n.id && s.to !== n.id) continue
      const rank = KIND_RANK[s.kind]
      if (!best || rank > best.rank || (rank === best.rank && s.lanes > best.lanes)) best = { id: n.id, rank, lanes: s.lanes }
    }
  }
  return best?.id ?? null
}

/** The road node nearest `p`. */
function nodeNear(roads: RoadNetwork, p: Vec2): string | null {
  let best: { id: string; d: number } | null = null
  for (const n of roads.nodes) {
    const d = Math.hypot(n.p.x - p.x, n.p.y - p.y)
    if (!best || d < best.d) best = { id: n.id, d }
  }
  return best?.id ?? null
}

/**
 * Sends one ambulance from the edge node on the biggest road to the road node
 * nearest the venue. It drives at free speed where a road is under 80% full (or
 * is an emergency route) and at the slow speed otherwise, never on a closed road,
 * and takes the quickest way. `freeFlowMinutes` is the same path at free speed.
 * `minutes` and `freeFlowMinutes` are null when no road leads there.
 */
export function ambulanceTrip(layout: Layout, load: Record<string, number>, atMin: number, options: AmbulanceOptions = {}): Ambulance | null {
  const { roads } = layout
  const from = startNode(roads)
  const to = nodeNear(roads, venueCentre(layout))
  if (from === null || to === null) return null
  const none: Ambulance = { fromNodeId: from, atMin, minutes: null, freeFlowMinutes: null }

  const index = new Map(roads.nodes.map((n, i) => [n.id, i]))
  const arcs: { to: number; sec: number; len: number }[][] = roads.nodes.map(() => [])
  for (const s of roads.segments) {
    const a = index.get(s.from)
    const b = index.get(s.to)
    if (a === undefined || b === undefined || options.closed?.has(s.id)) continue
    const len = lengthOf(s)
    const fast = options.emergency?.has(s.id) || (load[s.id] ?? 0) < SLOW_LOAD
    const sec = len / (fast ? FREE_SPEED : SLOW_SPEED)
    arcs[a].push({ to: b, sec, len })
    if (!s.oneway) arcs[b].push({ to: a, sec, len })
  }

  const n = roads.nodes.length
  const best = new Float64Array(n).fill(Infinity)
  const length = new Float64Array(n)
  const done = new Uint8Array(n)
  const source = index.get(from)!
  const goal = index.get(to)!
  best[source] = 0
  for (;;) {
    let u = -1
    for (let i = 0; i < n; i++) if (!done[i] && best[i] < Infinity && (u < 0 || best[i] < best[u])) u = i
    if (u < 0 || u === goal) break
    done[u] = 1
    for (const arc of arcs[u]) {
      if (best[u] + arc.sec < best[arc.to]) {
        best[arc.to] = best[u] + arc.sec
        length[arc.to] = length[u] + arc.len
      }
    }
  }
  if (best[goal] === Infinity) return none
  return { fromNodeId: from, atMin, minutes: round(best[goal] / 60), freeFlowMinutes: round(length[goal] / FREE_SPEED / 60) }
}

const round = (n: number) => Math.round(n * 100) / 100
