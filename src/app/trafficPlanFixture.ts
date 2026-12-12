// Mock traffic plan (B21), until lane A's findTrafficPlan (A26) is in src/sim. Built from the venue's real roads
// with plain shortest paths, so the places are sensible; it claims no effect: `after` repeats `before`, and the
// screen says the numbers with the plan are not worked out yet.
import type { Layout, RoadKind, RoadNetwork, RoadSegment, SimResult, TrafficNumbers, TrafficPlan, Vec2 } from '../shared/types'

const CLOSE_WITHIN_M = 100
const NO_PARKING_WITHIN_M = 300
const SHUTTLE_EVERY_MIN = 10
const RANK: Record<RoadKind, number> = { primary: 5, secondary: 4, tertiary: 3, residential: 2, service: 1, other: 0 }

const centre = (pts: Vec2[]): Vec2 => ({
  x: pts.reduce((a, p) => a + p.x, 0) / pts.length,
  y: pts.reduce((a, p) => a + p.y, 0) / pts.length,
})
export const segLength = (s: RoadSegment) => s.points.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - s.points[i].x, p.y - s.points[i].y), 0)
const near = (s: RoadSegment, p: Vec2, d: number) => s.points.some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= d)

/** Where people are going: the first target's centre, else the walk area's. */
export function venuePoint(layout: Layout): Vec2 {
  const t = layout.elements.find((e) => e.kind === 'target' && e.points.length)
  if (t) return centre(t.points)
  const { min, max } = layout.walkArea
  return { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2 }
}

/** Shortest drive from one node to another (oneway respected), as ordered segment ids; null if none. */
export function shortestPath(roads: RoadNetwork, from: string, to: string, avoid: Set<string> = new Set()): string[] | null {
  const out = new Map<string, { seg: RoadSegment; next: string }[]>()
  for (const s of roads.segments) {
    if (avoid.has(s.id)) continue
    out.set(s.from, [...(out.get(s.from) ?? []), { seg: s, next: s.to }])
    if (!s.oneway) out.set(s.to, [...(out.get(s.to) ?? []), { seg: s, next: s.from }])
  }
  const dist = new Map<string, number>([[from, 0]])
  const via = new Map<string, { prev: string; seg: string }>()
  const done = new Set<string>()
  while (true) {
    let cur: string | null = null
    for (const [n, d] of dist) if (!done.has(n) && (cur === null || d < dist.get(cur)!)) cur = n
    if (cur === null) return null
    if (cur === to) break
    done.add(cur)
    for (const { seg, next } of out.get(cur) ?? []) {
      const d = dist.get(cur)! + segLength(seg)
      if (d < (dist.get(next) ?? Infinity)) {
        dist.set(next, d)
        via.set(next, { prev: cur, seg: seg.id })
      }
    }
  }
  const path: string[] = []
  for (let n = to; n !== from; n = via.get(n)!.prev) path.unshift(via.get(n)!.seg)
  return path
}

/** The edge node on the biggest road, nearest the venue: where an ambulance or remote parking would be. */
export function mainEntry(roads: RoadNetwork, venue: Vec2): string | null {
  const edge = new Set(roads.nodes.filter((n) => n.edge).map((n) => n.id))
  const pos = new Map(roads.nodes.map((n) => [n.id, n.p]))
  let best: { id: string; rank: number; d: number } | null = null
  for (const s of roads.segments) {
    for (const id of [s.from, s.to]) {
      if (!edge.has(id)) continue
      const p = pos.get(id)!
      const c = { id, rank: RANK[s.kind], d: Math.hypot(p.x - venue.x, p.y - venue.y) }
      if (!best || c.rank > best.rank || (c.rank === best.rank && c.d < best.d)) best = c
    }
  }
  return best?.id ?? null
}

function nearestNode(roads: RoadNetwork, p: Vec2, skip: Set<string> = new Set()): string | null {
  let best: { id: string; d: number } | null = null
  for (const n of roads.nodes) {
    if (skip.has(n.id)) continue
    const d = Math.hypot(n.p.x - p.x, n.p.y - p.y)
    if (!best || d < best.d) best = { id: n.id, d }
  }
  return best?.id ?? null
}

export function numbersOf(result: SimResult): TrafficNumbers {
  return {
    maxJamLengthM: result.metrics.maxJamLengthM,
    avgCarDelayMin: result.metrics.avgCarDelayMin,
    throughDelayMin: 0,
    ambulanceMin: result.ambulance?.minutes ?? null,
  }
}

export function mockTrafficPlan(layout: Layout, result: SimResult): TrafficPlan {
  const roads = layout.roads
  const venue = venuePoint(layout)
  const before = numbersOf(result)
  const empty: TrafficPlan = { closedSegments: [], oneWay: [], noParking: [], emergencyRoute: [], diversions: [], before, after: before }
  const start = mainEntry(roads, venue)
  const end = nearestNode(roads, venue)
  if (!start || !end) return empty
  const emergencyRoute = shortestPath(roads, start, end) ?? []
  const onRoute = new Set(emergencyRoute)

  // A walking zone: the small roads right by the venue, except the one the ambulance needs.
  const closedSegments = roads.segments
    .filter((s) => !onRoute.has(s.id) && RANK[s.kind] <= RANK.residential && near(s, venue, CLOSE_WITHIN_M))
    .map((s) => s.id)
  const closed = new Set(closedSegments)
  const noParking = emergencyRoute.filter((id) => near(roads.segments.find((s) => s.id === id)!, venue, NO_PARKING_WITHIN_M))

  // Through traffic between the two biggest edge roads, if its usual way crosses the walking zone.
  const diversions: TrafficPlan['diversions'] = []
  const other = mainEntry({ ...roads, nodes: roads.nodes.filter((n) => n.id !== start) }, { x: -venue.x * 3, y: -venue.y * 3 })
  if (other) {
    const usual = shortestPath(roads, start, other)
    if (usual?.some((id) => closed.has(id))) {
      const around = shortestPath(roads, start, other, closed)
      if (around) diversions.push({ label: 'Through traffic', via: around })
    }
  }

  const stopNode = nearestNode(roads, venue, new Set(closedSegments.flatMap((id) => {
    const s = roads.segments.find((x) => x.id === id)!
    return [s.from, s.to]
  })))
  const stop = roads.nodes.find((n) => n.id === (stopNode ?? end))!.p
  return {
    closedSegments,
    oneWay: [],
    noParking,
    emergencyRoute,
    diversions,
    remoteParking: { nodeId: start, label: 'Remote parking', shuttleStop: stop, shuttleEveryMin: SHUTTLE_EVERY_MIN },
    before,
    after: before,
  }
}
