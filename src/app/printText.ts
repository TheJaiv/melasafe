// Print pack wording (pure, tested): the guest message, banner pages, volunteer cards and the
// one-page plan lists. No DOM and no maplibre import, so this runs in Node tests.
import type { EventPlan, Layout, LayoutElement, PlanTimeItem, SafetyPlan, Scenario, SignArrow, Vec2 } from '../shared/types'
import { nearestLabel } from './eventPlanView'
import { clockAt } from './scenario'

const n = (v: number) => Math.round(v).toLocaleString('en-IN')
const clean = (s: string | undefined) => (s ?? '').trim()

const centre = (pts: Vec2[]): Vec2 => ({
  x: pts.reduce((a, p) => a + p.x, 0) / pts.length,
  y: pts.reduce((a, p) => a + p.y, 0) / pts.length,
})

/** "Main gate" becomes "the main gate"; "BC gate" keeps its capitals. */
const the = (label: string) => `the ${/^[A-Z][a-z]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label}`

/** `https://wa.me/?text=<message>`: opens WhatsApp with the text ready, and the user picks who gets it. */
export const whatsappUrl = (text: string) => 'https://wa.me/?text=' + encodeURIComponent(text)

/** When the event starts, as a clock time ("7:00 PM"). No start time set means 6 PM. */
export const eventStart = (scenario: Scenario) => clockAt(scenario.startClock, 0)

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2026-12-31" (a date input's value) as "Thursday, 31 December 2026". Anything else gives "". */
export function formatEventDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return ''
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return ''
  return `${DAYS[date.getUTCDay()]}, ${d} ${MONTHS[mo - 1]} ${y}`
}

/** The gate guests are asked to use: the widest one people can enter by. */
function entryGate(layout: Layout): LayoutElement | undefined {
  const width = (g: LayoutElement) =>
    g.width ?? (g.points.length > 1 ? Math.hypot(g.points[1].x - g.points[0].x, g.points[1].y - g.points[0].y) : 0)
  return layout.elements
    .filter((e) => e.kind === 'gate' && e.points.length > 0 && e.role !== 'exit')
    .sort((a, b) => width(b) - width(a))[0]
}

/**
 * The message for guests. The written one (SafetyPlan.guestMessage) when there is one, otherwise a template:
 * event, start time, which gate, where to park and what to do when the lots are full. Numbers: only the time.
 */
export function guestMessage(plan: EventPlan, layout: Layout, scenario: Scenario, safety?: SafetyPlan | null, dateText = ''): string {
  const written = clean(safety?.guestMessage)
  if (written) return written

  const lines = [`${scenario.name} at ${layout.name}${dateText ? `, ${dateText}` : ''}: it starts at ${eventStart(scenario)}.`]
  const gate = entryGate(layout)
  if (gate?.label) lines.push(`Please come in by ${the(gate.label)}.`)
  const lots = [...plan.parking].sort((a, b) => a.fillOrder - b.fillOrder)
  if (lots.length === 0) {
    lines.push('There is no parking inside, so please come on foot or by auto.')
  } else {
    lines.push(`Parking: please use ${lots.map((l) => l.label).join(', then ')}.`)
    if (lots.length > 1) lines.push('When a lot is full, a volunteer will send you to the next one.')
    lines.push('If every lot is full, please share a car, come by auto, or park on a nearby road and walk.')
  }
  lines.push('Please walk slowly, do not push, and keep children by the hand.')
  return lines.join('\n')
}

export interface BannerPage {
  id: string
  arrow: SignArrow
  /** Text in the language of the written plan (the English label when there is none). */
  text: string
  /** The English label under it, only when the plan is not in English and the text differs. */
  english?: string
  audience: 'walk' | 'drive'
  /** Where it goes, for the organiser: "the main gate". */
  place: string
}

/** One page per banner: the written text by id (else the label), with English under it when the plan is not in English. */
export function bannerPages(plan: EventPlan, layout: Layout, safety?: SafetyPlan | null): BannerPage[] {
  const texts = new Map((safety?.signTexts ?? []).map((t) => [t.id, clean(t.text)]))
  const other = !!safety && safety.language !== 'en'
  return plan.signs.map((s) => {
    const text = texts.get(s.id) || s.label
    const english = other && text.toLowerCase() !== s.label.trim().toLowerCase() ? s.label : undefined
    return { id: s.id, arrow: s.arrow, text, english, audience: s.audience, place: nearestLabel(layout, s.p) }
  })
}

/** "7:00 PM to 8:20 PM": from the first thing on the timeline to the last. Empty when there is no timeline. */
export function timelineWindow(timeline: PlanTimeItem[], startClock: string | undefined): string {
  if (timeline.length === 0) return ''
  const from = Math.min(...timeline.map((t) => t.atMin))
  const to = Math.max(...timeline.map((t) => t.untilMin ?? t.atMin))
  const a = clockAt(startClock, from)
  const b = clockAt(startClock, to)
  return a === b ? a : `${a} to ${b}`
}

export interface VolunteerCard {
  id: string
  people: number
  /** "the main gate" */
  place: string
  duty: string
  window: string
}

/** One card per post: id, place, duty (the written duty card by id, else the plan's) and the time window. */
export function volunteerCards(plan: EventPlan, layout: Layout, scenario: Scenario, safety?: SafetyPlan | null): VolunteerCard[] {
  const cards = new Map((safety?.postCards ?? []).map((c) => [c.id, clean(c.text)]))
  const window = timelineWindow(plan.timeline, scenario.startClock)
  return plan.posts.map((v) => ({
    id: v.id,
    people: v.people,
    place: nearestLabel(layout, v.p),
    duty: cards.get(v.id) || v.duty,
    window,
  }))
}

const ARROW_WORDS: Record<SignArrow, string> = { straight: 'straight on', left: 'turn left', right: 'turn right' }

export interface PlanLists {
  parking: string[]
  banners: string[]
  barricades: string[]
  volunteers: string[]
  timeline: string[]
}

/** The five lists of the printed plan, one short line each, numbered like the pins on the map. */
export function planLists(plan: EventPlan, layout: Layout, scenario: Scenario): PlanLists {
  const at = (min: number) => clockAt(scenario.startClock, min)
  const none = (lines: string[], text = 'None needed.') => (lines.length ? lines : [text])

  const parking = plan.parking.map(
    (l, i) =>
      `P${i + 1} ${l.label}: ${n(l.carsParked)} of ${n(l.capacity)} cars${l.fullAtMin !== undefined ? `, full at ${at(l.fullAtMin)}` : ''}`,
  )
  if (plan.overflowCars > 0)
    parking.push(`${n(plan.overflowCars)} cars will not fit: ask guests to share cars or come by auto, or find more parking nearby.`)

  const banners = plan.signs.map(
    (s) =>
      `${s.id} “${s.label}”, ${ARROW_WORDS[s.arrow]}, near ${nearestLabel(layout, s.p)}${s.audience === 'drive' ? ', for cars' : ''}`,
  )
  const barricades = plan.barricades.map(
    (b) => `${b.id} ${b.reason}${b.points.length ? `, near ${nearestLabel(layout, centre(b.points))}` : ''}`,
  )
  const volunteers = plan.posts.map(
    (v) => `${v.id} (${v.people} ${v.people === 1 ? 'person' : 'people'}) near ${nearestLabel(layout, v.p)}: ${v.duty}`,
  )
  const timeline = plan.timeline.map((t) => `${at(t.atMin)}${t.untilMin !== undefined ? ` to ${at(t.untilMin)}` : ''} – ${t.text}`)

  return {
    parking: none(parking, 'No parking drawn.'),
    banners: none(banners),
    barricades: none(barricades),
    volunteers: none(volunteers),
    timeline: none(timeline, 'No times set.'),
  }
}

/**
 * How tall the map picture on the plan page may be, in mm. A4 gives 277 mm inside the margins; the title,
 * verdict and footer take about 70, and the lists (two columns, about 55 characters a line) take the rest.
 * Long lists get a smaller map, so the plan always stays on one page.
 */
export function mapHeightMm(lists: PlanLists): number {
  const lines = Object.values(lists)
    .flat()
    .reduce((sum, line) => sum + Math.ceil(line.length / 55), 0)
  const listsMm = (lines * 4 + 5 * 6.5) / 2
  return Math.round(Math.max(45, Math.min(125, 277 - 70 - listsMm - 8)))
}

export interface MapPin {
  /** "P1", "S2", "B1", "V3": the same labels as the pins on the screen map. */
  label: string
  kind: 'parking' | 'sign' | 'barricade' | 'post'
  p: Vec2
  /** Signs only: map direction the route goes on, degrees, 0 = north. */
  headingDeg?: number
}

/** Where each pin goes on the printed map image (the screen pins are page elements, so they are not in the map canvas). */
export function mapPins(plan: EventPlan, layout: Layout): MapPin[] {
  const pins: MapPin[] = []
  plan.parking.forEach((lot, i) => {
    const e = layout.elements.find((x) => x.id === lot.lotId)
    if (e?.points.length) pins.push({ label: `P${i + 1}`, kind: 'parking', p: centre(e.points) })
  })
  for (const s of plan.signs) pins.push({ label: s.id, kind: 'sign', p: s.p, headingDeg: s.headingDeg })
  for (const b of plan.barricades) if (b.points.length) pins.push({ label: b.id, kind: 'barricade', p: centre(b.points) })
  for (const v of plan.posts) pins.push({ label: v.id, kind: 'post', p: v.p })
  return pins
}
