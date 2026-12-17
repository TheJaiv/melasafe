// Print pack wording (pure, tested): the guest message, banner pages, volunteer cards and the
// one-page plan lists. No DOM and no maplibre import, so this runs in Node tests.
import type { EventPlan, Language, Layout, Metrics, PlanTimeItem, SafetyPlan, Scenario, SignArrow, Vec2 } from '../shared/types'
import { guestGates } from './firstScreens'
import { nearestLabel } from './eventPlanView'
import { clockAt } from './scenario'
import { barricadeInHindi, dutyInHindi, formatEventDateHindi, labelInHindi, placeInHindi, timelineInHindi } from './hindi'

const n = (v: number) => Math.round(v).toLocaleString('en-IN')
const clean = (s: string | undefined) => (s ?? '').trim()

const centre = (pts: Vec2[]): Vec2 => ({
  x: pts.reduce((a, p) => a + p.x, 0) / pts.length,
  y: pts.reduce((a, p) => a + p.y, 0) / pts.length,
})

/** "Main gate" becomes "the main gate"; "BC gate" and names like "Ganga Dwar side gate" keep their capitals. */
const the = (label: string) =>
  `the ${/^[A-Z][a-z-]*( [a-z(]|$)/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label}`

/** `https://wa.me/?text=<message>`: opens WhatsApp with the text ready, and the user picks who gets it. */
export const whatsappUrl = (text: string) => 'https://wa.me/?text=' + encodeURIComponent(text)

/** When the event starts, as a clock time ("7:00 PM"). No start time set means 6 PM. */
export const eventStart = (scenario: Scenario) => clockAt(scenario.startClock, 0)

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2026-12-31" (a date input's value) as "Thursday, 31 December 2026" (B47: in Hindi, "गुरुवार, 31 दिसंबर 2026"). Anything else gives "". */
export function formatEventDate(iso: string, language: Language = 'en'): string {
  if (language === 'hi') return formatEventDateHindi(iso)
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return ''
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return ''
  return `${DAYS[date.getUTCDay()]}, ${d} ${MONTHS[mo - 1]} ${y}`
}

/** B47: the AI-written texts are used only when they are in the language chosen for the papers. */
const writtenIn = (safety: SafetyPlan | null | undefined, language: Language | undefined) =>
  safety && (language === undefined || safety.language === language) ? safety : null

/**
 * The message for guests. The written one (SafetyPlan.guestMessage) when there is one, otherwise a template:
 * event, start time, which gate, where to park and what to do when the lots are full. Numbers: only the time.
 */
export function guestMessage(
  plan: EventPlan,
  layout: Layout,
  scenario: Scenario,
  safety?: SafetyPlan | null,
  dateText = '',
  metrics?: Metrics | null,
  language?: Language,
): string {
  const written = clean(writtenIn(safety, language)?.guestMessage)
  if (written) return written
  if (language === 'hi') return guestMessageHindi(plan, layout, scenario, dateText, metrics)

  const lines = [`${scenario.name} at ${layout.name}${dateText ? `, ${dateText}` : ''}: it starts at ${eventStart(scenario)}.`]
  // The widest gate people can enter by, never the one the run flags for crush risk while another is left (B23).
  const gate = guestGates(layout, metrics)[0]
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

/** B47: the guest message in Hindi, the same lines as the English one. */
function guestMessageHindi(plan: EventPlan, layout: Layout, scenario: Scenario, dateText: string, metrics?: Metrics | null): string {
  const lines = [`${layout.name} में ${scenario.name}${dateText ? `, ${dateText}` : ''}: ${eventStart(scenario)} से शुरू।`]
  const gate = guestGates(layout, metrics)[0]
  if (gate?.label) lines.push(`कृपया ${gate.label} से आएँ।`)
  const lots = [...plan.parking].sort((a, b) => a.fillOrder - b.fillOrder)
  if (lots.length === 0) {
    lines.push('अंदर पार्किंग नहीं है, इसलिए कृपया पैदल या ऑटो से आएँ।')
  } else {
    lines.push(`पार्किंग: कृपया ${lots.map((l) => l.label).join(', फिर ')} का उपयोग करें।`)
    if (lots.length > 1) lines.push('एक पार्किंग भर जाए तो स्वयंसेवक आपको अगली पार्किंग भेजेंगे।')
    lines.push('सब पार्किंग भर जाएँ तो कृपया एक गाड़ी में मिलकर आएँ, ऑटो से आएँ, या पास की सड़क पर गाड़ी लगाकर पैदल आएँ।')
  }
  lines.push('कृपया धीरे चलें, धक्का न दें, और बच्चों का हाथ पकड़े रहें।')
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

/**
 * One page per banner: the written text by id (else the label), with English under it when the papers are not in
 * English. `language` (B47) is the papers' language; without it, the written plan's.
 */
export function bannerPages(plan: EventPlan, layout: Layout, safety?: SafetyPlan | null, language?: Language): BannerPage[] {
  const lang = language ?? safety?.language ?? 'en'
  const texts = new Map((writtenIn(safety, language)?.signTexts ?? []).map((t) => [t.id, clean(t.text)]))
  const other = lang !== 'en'
  return plan.signs.map((s) => {
    const text = texts.get(s.id) || (lang === 'hi' ? labelInHindi(s.label) : s.label)
    const english = other && text.toLowerCase() !== s.label.trim().toLowerCase() ? s.label : undefined
    const place = nearestLabel(layout, s.p)
    return { id: s.id, arrow: s.arrow, text, english, audience: s.audience, place: lang === 'hi' ? placeInHindi(place) : place }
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
  /** Gate cards only (A30): the rule, then one line per check time with room to write the count. */
  stop?: { rule: string; lines: string[] }
  window: string
}

/** The stop-entry rule (A30) in the card's language, with a gap to write the count in. */
function stopRule(checks: NonNullable<EventPlan['posts'][number]['stopEntry']>, language: string | undefined): VolunteerCard['stop'] {
  const hi = language === 'hi'
  return {
    rule: hi
      ? 'प्रवेश रोकें: अंदर जाने वालों को गिनें। दिए समय तक इस संख्या से ज़्यादा लोग अंदर जा चुके हों, तो 5 मिनट के लिए द्वार बंद करें और मुख्य चौकी को सूचना दें।'
      : 'Stop entry: count people going in. If more than this have gone in by the time shown, close for 5 minutes and send word to the main post.',
    lines: checks.map((c) => {
      const n = c.people.toLocaleString('en-IN')
      return hi ? `${c.byClock} तक: ${n}। गिनती:` : `By ${c.byClock}: ${n}. Counted:`
    }),
  }
}

const ownDuty = (written: string | undefined) => (written && !/[\d०-९]{1,2}:[\d०-९]{2}/.test(written) ? written : '')

/**
 * One card per post: id, place, duty (the written duty card by id, else the plan's) and the time window.
 * `language` (B47) is the papers' language; without it, the written plan's. In Hindi the planner's duty is translated.
 */
export function volunteerCards(plan: EventPlan, layout: Layout, scenario: Scenario, safety?: SafetyPlan | null, language?: Language): VolunteerCard[] {
  const lang = language ?? safety?.language ?? 'en'
  const hi = lang === 'hi'
  const cards = new Map((writtenIn(safety, language)?.postCards ?? []).map((c) => [c.id, clean(c.text)]))
  // A full place has no "Everyone is in" line, but people are still turned back until the last have come, and the
  // stop-entry counts run until then (A41).
  const stillComing = scenario.mode === 'exit-all' || plan.timeline.length === 0 ? [] : [{ atMin: scenario.arrivalEndMin, text: '' }]
  const window = timelineWindow([...plan.timeline, ...stillComing], scenario.startClock)
  return plan.posts.map((v) => {
    const place = nearestLabel(layout, v.p)
    return {
      id: v.id,
      people: v.people,
      place: hi ? placeInHindi(place) : place,
      // A written card with its own clock times would give one post two shifts (A41): the planner's duty is used instead.
      duty: ownDuty(cards.get(v.id)) || (hi ? dutyInHindi(v.duty) : v.duty),
      ...(v.stopEntry?.length && { stop: stopRule(v.stopEntry, lang) }),
      window: hi ? window.replace(' to ', ' से ') + (window.includes(' to ') ? ' तक' : '') : window,
    }
  })
}

const ARROW_WORDS: Record<SignArrow, string> = { straight: 'straight on', left: 'turn left', right: 'turn right' }
const ARROW_WORDS_HI: Record<SignArrow, string> = { straight: 'सीधे', left: 'बाएँ मुड़ें', right: 'दाएँ मुड़ें' }

export interface PlanLists {
  parking: string[]
  banners: string[]
  barricades: string[]
  volunteers: string[]
  timeline: string[]
}

/** Lines that say the same are one line with all their numbers (B39): "B1, B2 Keeps the way in and out apart, near the main gate". */
function mergeSame(items: { id: string; text: string }[]): string[] {
  const ids = new Map<string, string[]>()
  for (const { id, text } of items) ids.set(text, [...(ids.get(text) ?? []), id])
  return [...ids].map(([text, all]) => `${all.join(', ')} ${text}`)
}

/** The five lists of the printed plan, one short line each, numbered like the pins on the map. */
export function planLists(plan: EventPlan, layout: Layout, scenario: Scenario, nothing?: string, language: Language = 'en'): PlanLists {
  if (language === 'hi') return planListsHindi(plan, layout, scenario, nothing ?? 'कोई ज़रूरत नहीं।')
  const at = (min: number) => clockAt(scenario.startClock, min)
  // `nothing`: the quick check knows too little to say none is needed (B39).
  const none = (lines: string[], text = nothing ?? 'None needed.') => (lines.length ? lines : [text])

  const parking = plan.parking.map(
    (l, i) =>
      `P${i + 1} ${l.label}: ${n(l.carsParked)} of ${n(l.capacity)} cars${l.fullAtMin !== undefined ? `, full at ${at(l.fullAtMin)}` : ''}`,
  )
  if (plan.overflowCars > 0)
    parking.push(`${n(plan.overflowCars)} cars will not fit: ask guests to share cars or come by auto, or find more parking nearby.`)

  const banners = mergeSame(
    plan.signs.map((s) => ({
      id: s.id,
      text: `“${s.label}”, ${ARROW_WORDS[s.arrow]}, near ${nearestLabel(layout, s.p)}${s.audience === 'drive' ? ', for cars' : ''}`,
    })),
  )
  const barricades = mergeSame(
    plan.barricades.map((b) => ({ id: b.id, text: `${b.reason}${b.points.length ? `, near ${nearestLabel(layout, centre(b.points))}` : ''}` })),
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

/** B47: the same five lists in Hindi. Names stay as drawn; the planner's sentences go through hindi.ts. */
function planListsHindi(plan: EventPlan, layout: Layout, scenario: Scenario, nothing: string): PlanLists {
  const at = (min: number) => clockAt(scenario.startClock, min)
  const none = (lines: string[], text = nothing) => (lines.length ? lines : [text])
  const near = (p: Vec2) => `${placeInHindi(nearestLabel(layout, p))} के पास`
  const parking = plan.parking.map(
    (l, i) => `P${i + 1} ${l.label}: ${n(l.capacity)} में से ${n(l.carsParked)} गाड़ियाँ${l.fullAtMin !== undefined ? `, ${at(l.fullAtMin)} पर भर गई` : ''}`,
  )
  if (plan.overflowCars > 0)
    parking.push(`${n(plan.overflowCars)} गाड़ियों को जगह नहीं मिलेगी: मेहमानों से एक गाड़ी में मिलकर या ऑटो से आने को कहें, या पास में और पार्किंग ढूँढें।`)
  const banners = mergeSame(
    plan.signs.map((s) => ({
      id: s.id,
      text: `“${labelInHindi(s.label)}”, ${ARROW_WORDS_HI[s.arrow]}, ${near(s.p)}${s.audience === 'drive' ? ', गाड़ियों के लिए' : ''}`,
    })),
  )
  const barricades = mergeSame(
    plan.barricades.map((b) => ({ id: b.id, text: `${barricadeInHindi(b.reason)}${b.points.length ? `, ${near(centre(b.points))}` : ''}` })),
  )
  const volunteers = plan.posts.map((v) => `${v.id} (${v.people} ${v.people === 1 ? 'व्यक्ति' : 'लोग'}) ${near(v.p)}: ${dutyInHindi(v.duty)}`)
  const timeline = plan.timeline.map(
    (t) => `${at(t.atMin)}${t.untilMin !== undefined ? ` से ${at(t.untilMin)} तक` : ''} – ${timelineInHindi(t.text)}`,
  )
  return {
    parking: none(parking, 'कोई पार्किंग नहीं बनाई गई।'),
    banners: none(banners),
    barricades: none(barricades),
    volunteers: none(volunteers),
    timeline: none(timeline, 'कोई समय तय नहीं।'),
  }
}

/**
 * How tall the map picture on the plan page may be, in mm (B39: it fills the free space). A4 gives 277 mm inside the
 * margins. The title, date, caption and footer take 35, the verdict and the notes under it take what their length
 * needs, and the lists (two columns, about 55 characters a line) take the rest, with 5 mm to spare.
 * Long lists get a smaller map, so the plan always stays on one page. Measured on the printed Pushkar plan.
 */
export function mapHeightMm(lists: PlanLists, verdict = '', notes: string[] = []): number {
  const rows = (text: string, perLine: number) => Math.ceil(text.length / perLine)
  const lines = Object.values(lists)
    .flat()
    .reduce((sum, line) => sum + rows(line, 55), 0)
  const listsMm = (lines * 4 + 5 * 6.5) / 2
  const headMm = 35 + rows(verdict, 90) * 5.7 + notes.reduce((sum, note) => sum + rows(note, 100) * 4.8 + 2, 0)
  return Math.round(Math.max(45, Math.min(185, 277 - headMm - listsMm - 5)))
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
