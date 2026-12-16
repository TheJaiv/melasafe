// Traffic plan and arrival slot wording (B21). Pure, tested. The advisory and slot messages here are the
// on-device template; /api/advise writes its own when it is asked for a safety plan.
import type { ArrivalSlot, Layout, RoadNetwork, RoadSegment, Scenario, SimResult, TrafficPlan, Vec2 } from '../shared/types'
import { clockAt } from './scenario'

/** Free speed for an ambulance on an empty road (src/sim/traffic.ts FREE_SPEED, 25 km/h). */
const FREE_KMH = 25
const ADVISORY_MAX = 900
const SLOT_MESSAGE_MAX = 300

export const segLength = (s: RoadSegment) => s.points.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - s.points[i].x, p.y - s.points[i].y), 0)
const n = (v: number) => Math.round(v).toLocaleString('en-IN')

/** Road names for a list of segment ids, each once, in order; unnamed ones counted. */
export function roadNames(roads: RoadNetwork, ids: string[]): string {
  const names: string[] = []
  let unnamed = 0
  for (const id of ids) {
    const s = roads.segments.find((x) => x.id === id)
    if (!s) continue
    if (s.name) {
      if (!names.includes(s.name)) names.push(s.name)
    } else unnamed++
  }
  const parts = [...names]
  if (unnamed) parts.push(names.length ? `${unnamed} unnamed ${unnamed === 1 ? 'lane' : 'lanes'}` : `${unnamed} ${unnamed === 1 ? 'lane' : 'lanes'} with no name on the map`)
  if (parts.length <= 1) return parts[0] ?? ''
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

export const routeKm = (roads: RoadNetwork, ids: string[]) =>
  ids.reduce((a, id) => a + segLength(roads.segments.find((s) => s.id === id) ?? { points: [] } as never), 0) / 1000

/** The headline: the ambulance time now and with the plan, or what is known so far. */
export function ambulanceLine(plan: TrafficPlan, roads: RoadNetwork, result: SimResult, scenario: Scenario, mock: boolean): string {
  const km = routeKm(roads, plan.emergencyRoute)
  const free = (km / FREE_KMH) * 60
  const at = result.ambulance ? ` at ${clockAt(scenario.startClock, result.ambulance.atMin)}` : ''
  const now = plan.before.ambulanceMin
  const then = plan.after.ambulanceMin
  if (now !== null && !mock && then !== null) return `Ambulance to the venue${at}: ${n(now)} min now, ${n(then)} min with this plan.`
  if (now !== null) return `Ambulance to the venue${at}: ${n(now)} min in this run's traffic. With the plan: not worked out yet.`
  if (!plan.emergencyRoute.length) return 'No road reaches the venue from the edge of the map, so there is no ambulance route.'
  return `Ambulance route: ${km.toFixed(1)} km, about ${Math.max(1, Math.round(free))} min on empty roads. Its time in the event traffic is not measured yet.`
}

/** Before and after rows; `after` is shown only when the simulator worked it out. */
export function trafficRows(plan: TrafficPlan, mock: boolean): { label: string; before: string; after: string }[] {
  const later = (v: string) => (mock ? 'not worked out yet' : v)
  const min = (v: number) => `${v.toFixed(1)} min`
  return [
    { label: 'Longest car queue', before: `${n(plan.before.maxJamLengthM)} m`, after: later(`${n(plan.after.maxJamLengthM)} m`) },
    { label: 'Delay for event cars', before: min(plan.before.avgCarDelayMin), after: later(min(plan.after.avgCarDelayMin)) },
    {
      label: 'Delay for other traffic',
      before: mock ? 'not measured yet' : min(plan.before.throughDelayMin),
      after: later(min(plan.after.throughDelayMin)),
    },
  ]
}

/** Named roads only, for sentences: "Brahma Temple Road and Badi Basti", or '' if none has a name. */
function named(roads: RoadNetwork, ids: string[]): string {
  const names = [...new Set(ids.map((id) => roads.segments.find((s) => s.id === id)?.name).filter((x): x is string => !!x))]
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** Advisory in the style police publish before big events. Uses only road names from the map. */
export function trafficAdvisory(plan: TrafficPlan, layout: Layout, scenario: Scenario): string {
  const roads = layout.roads
  const from = clockAt(scenario.startClock, Math.max(0, scenario.arrivalStartMin - 30))
  const to = clockAt(scenario.startClock, scenario.durationMin)
  const marked = (ids: string[], what: string) => {
    const names = named(roads, ids)
    return names ? `${names} (${what} marked on the map)` : `the ${what} marked on the map`
  }
  const lines = [`Traffic advisory, ${scenario.name}, ${from} to ${to}.`]
  if (plan.closedSegments.length) lines.push(`Closed to vehicles: ${marked(plan.closedSegments, 'stretches')}.`)
  for (const w of plan.oneWay.slice(0, 3)) lines.push(`One way: ${marked([w.segmentId], 'direction')}.`)
  for (const d of plan.diversions) lines.push(`${d.label}: go by ${marked(d.via, 'route')}.`)
  if (plan.noParking.length) lines.push(`No parking on ${marked(plan.noParking, 'stretches')}.`)
  if (plan.remoteParking) {
    const at = roads.segments.filter((s) => s.from === plan.remoteParking!.nodeId || s.to === plan.remoteParking!.nodeId).map((s) => s.id)
    const where = named(roads, at)
    lines.push(
      `Park at the ${plan.remoteParking.label.toLowerCase()}${where ? ` on ${where}` : ''}, where the main road enters the area; ` +
        `a shuttle runs to the venue every ${plan.remoteParking.shuttleEveryMin} minutes.`,
    )
  }
  if (plan.emergencyRoute.length) lines.push(`Keep the ambulance route clear at all times: ${marked(plan.emergencyRoute, 'route')}.`)
  lines.push('On foot: use the footpaths and follow the volunteers.')
  let text = lines.join(' ')
  if (text.length > ADVISORY_MAX) text = text.slice(0, ADVISORY_MAX - 1).replace(/\s+\S*$/, '') + '…'
  return text
}

/** Arrival slots for a staggered crowd: one per `slotMin` of the arrival window, gates and lots taken in turn. */
export function arrivalSlots(layout: Layout, scenario: Scenario, slotMin = 30): ArrivalSlot[] {
  const gates = layout.elements.filter((e) => e.kind === 'gate' && e.role !== 'exit')
  const lots = layout.elements.filter((e) => e.kind === 'parking')
  if (!gates.length || scenario.mode === 'exit-all') return []
  const start = scenario.arrivalStartMin
  const span = Math.max(1, scenario.arrivalEndMin - start)
  const count = Math.max(1, Math.round(span / slotMin))
  const people = scenario.walkers + scenario.cars * scenario.peoplePerCar + scenario.twoWheelers * 2
  return Array.from({ length: count }, (_, i) => {
    const fromMin = Math.round(start + (span * i) / count)
    const toMin = Math.round(start + (span * (i + 1)) / count)
    const share = Math.round((people * (i + 1)) / count) - Math.round((people * i) / count)
    return {
      fromMin,
      toMin,
      gateId: gates[i % gates.length].id,
      ...(lots.length && scenario.cars > 0 ? { lotId: lots[i % lots.length].id } : {}),
      people: share,
    }
  })
}

const labelOf = (layout: Layout, id: string | undefined, fallback: string) => layout.elements.find((e) => e.id === id)?.label || fallback

/** The message for one slot's group of guests. */
export function slotMessage(slot: ArrivalSlot, layout: Layout, scenario: Scenario): string {
  const from = clockAt(scenario.startClock, slot.fromMin)
  const to = clockAt(scenario.startClock, slot.toMin)
  const parts = [
    `${scenario.name}: please come between ${from} and ${to}.`,
    `Enter by the ${labelOf(layout, slot.gateId, 'gate').toLowerCase()}.`,
    slot.lotId ? `If you drive, park in ${labelOf(layout, slot.lotId, 'the parking')}.` : '',
    'Coming in your time slot means nobody waits long at the gate.',
  ]
  return parts.filter(Boolean).join(' ').slice(0, SLOT_MESSAGE_MAX)
}

/** Map positions of a few things, for the traffic map's labels. */
export function nodePoint(roads: RoadNetwork, id: string): Vec2 | null {
  return roads.nodes.find((x) => x.id === id)?.p ?? null
}
