// Test data: an event plan made from the layout and the run with simple rules, in the shape of EventPlan. The app never shows it; its
// plans come from buildEventPlan (src/sim/eventPlan.ts).
import {
  DENSITY_AMBER,
  DENSITY_DANGER,
  type EventPlan,
  type Layout,
  type LayoutElement,
  type PlanBarricade,
  type PlanLot,
  type PlanPost,
  type PlanSign,
  type PlanTimeItem,
  type Scenario,
  type SimResult,
  type Vec2,
} from '../shared/types'

const TWO_WHEELER_PEOPLE = 2 // as in src/sim/traffic.ts

export function peopleExpected(s: Scenario): number {
  return s.walkers + s.cars * s.peoplePerCar + s.twoWheelers * TWO_WHEELER_PEOPLE
}

const centre = (pts: Vec2[]): Vec2 => ({
  x: pts.reduce((a, p) => a + p.x, 0) / pts.length,
  y: pts.reduce((a, p) => a + p.y, 0) / pts.length,
})
const heading = (from: Vec2, to: Vec2) => Math.round(((Math.atan2(to.x - from.x, to.y - from.y) * 180) / Math.PI + 360) % 360)
const name = (e: LayoutElement | undefined, fallback: string) => e?.label || fallback
const round = (v: number) => Math.round(v * 10) / 10

export function mockEventPlan(layout: Layout, scenario: Scenario, result: SimResult): EventPlan {
  const m = result.metrics
  const of = (kind: LayoutElement['kind']) => layout.elements.filter((e) => e.kind === kind && e.points.length > 0)
  const gates = of('gate')
  const lots = of('parking')
  const target = of('target')[0]
  const dropoff = of('dropoff')[0]
  const goal = target ? centre(target.points) : { x: 0, y: 0 }

  // Parking: fill in drawn order (A18 orders by when each lot starts filling).
  let left = scenario.cars
  const parking: PlanLot[] = lots.map((lot, i) => {
    const capacity = lot.capacity ?? 0
    const report = result.lots?.find((r) => r.lotId === lot.id)
    const carsParked = report ? report.carsParked : Math.min(capacity, left)
    left -= carsParked
    return {
      lotId: lot.id,
      label: name(lot, `Parking ${String.fromCharCode(65 + i)}`),
      capacity,
      carsParked,
      fullAtMin:
        report?.fullAtSec !== undefined ? round(report.fullAtSec / 60) : carsParked >= capacity && capacity > 0 ? 20 + 10 * i : undefined,
      fillOrder: i + 1,
    }
  })
  const overflowCars = result.overflowCars ?? Math.max(0, left)

  // Banners: one at each gate pointing to where people go, one at the drop-off pointing to parking.
  const signs: PlanSign[] = []
  for (const g of gates) {
    // A few metres inside the gate, so the banner does not sit on the gate's volunteer post.
    const c = centre(g.points)
    const d = Math.hypot(goal.x - c.x, goal.y - c.y) || 1
    const step = Math.min(8, d / 2)
    const p = { x: round(c.x + ((goal.x - c.x) / d) * step), y: round(c.y + ((goal.y - c.y) / d) * step) }
    signs.push({
      id: '',
      p,
      headingDeg: heading(p, goal),
      arrow: 'straight',
      audience: 'walk',
      kind: 'event',
      label: name(target, 'Event'),
    })
  }
  if (dropoff && lots[0]) {
    const p = dropoff.points[0]
    signs.push({
      id: '',
      p,
      headingDeg: heading(p, centre(lots[0].points)),
      arrow: 'left',
      audience: 'drive',
      kind: 'parking',
      label: parking[0].label,
    })
  }
  signs.forEach((s, i) => (s.id = `S${i + 1}`))

  // Barricades: a queue line inside each gate used both ways when it gets crowded.
  const barricades: PlanBarricade[] = []
  if (m.peakDensity >= DENSITY_AMBER) {
    for (const g of gates.filter((g) => (g.role ?? 'both') === 'both')) {
      const p = centre(g.points)
      const len = Math.hypot(goal.x - p.x, goal.y - p.y) || 1
      const ux = (goal.x - p.x) / len
      const uy = (goal.y - p.y) / len
      const end = Math.min(15, len)
      barricades.push({
        id: `B${barricades.length + 1}`,
        points: [p, { x: p.x + ux * end, y: p.y + uy * end }],
        kind: 'split',
        reason: 'Keeps people coming in apart from people leaving',
      })
    }
  }

  // Volunteer posts: each gate, the busiest spot, each lot.
  const posts: PlanPost[] = []
  const add = (p: Vec2, people: number, duty: string) => posts.push({ id: `V${posts.length + 1}`, p, people, duty })
  for (const g of gates)
    add(
      centre(g.points),
      m.peakDensity >= DENSITY_DANGER ? 3 : 2,
      `At ${name(g, 'the gate')}: keep people moving, one way in and one way out`,
    )
  if (m.peakDensity >= DENSITY_AMBER) add({ ...m.peakDensityAt }, 2, 'Busiest spot: hold new arrivals when it fills up')
  parking.forEach((lot, i) => {
    const next = parking[i + 1]
    add({ ...lots[i].points[0] }, 1, next ? `Close ${lot.label} when full and send cars to ${next.label}` : `Close ${lot.label} when full`)
  })

  // Timeline, in minutes from the start.
  const timeline: PlanTimeItem[] = [{ atMin: scenario.arrivalStartMin, untilMin: scenario.arrivalEndMin, text: 'Guests arrive' }]
  for (const [i, lot] of parking.entries())
    if (lot.fullAtMin !== undefined)
      timeline.push({
        atMin: lot.fullAtMin,
        text: parking[i + 1] ? `${lot.label} full: send cars to ${parking[i + 1].label}` : `${lot.label} full`,
      })
  if (m.minutesAboveDanger >= 1) {
    const at = Math.max(0, Math.round(m.peakDensityAtSec / 60 - m.minutesAboveDanger / 3))
    timeline.push({
      atMin: at,
      untilMin: at + Math.round(m.minutesAboveDanger),
      text: 'Crush risk near the busiest spot: pause entry and let people in in batches',
    })
  } else if (m.peakDensity >= DENSITY_AMBER) {
    const at = Math.round(m.peakDensityAtSec / 60)
    timeline.push({ atMin: Math.max(0, at - 5), untilMin: at + 5, text: 'Crowded near the busiest spot' })
  }
  timeline.push({ atMin: Math.round(m.timeToClearMin), text: 'Everyone is in' })
  timeline.sort((a, b) => a.atMin - b.atMin)

  const verdict =
    m.minutesAboveDanger >= 1 ? 'unsafe' : m.peakDensity >= DENSITY_AMBER || overflowCars > 0 || m.maxJamLengthM >= 200 ? 'tight' : 'safe'

  return { verdict, expectedPeople: peopleExpected(scenario), safeLimit: null, parking, overflowCars, signs, barricades, posts, timeline }
}
