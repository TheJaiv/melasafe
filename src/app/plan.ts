// Safety plan helpers (pure, tested): the /api/advise request, checking its reply, and a template plan
// written on this device when the plan service cannot be reached at all. The server has its own
// template (model "fallback"); this one (model "local") covers no network or a missing API.
import { flaggedGate, isExitRun } from './firstScreens'
import { MAX_PER_M2 } from '../sim/crowd'
import { slotMessage, trafficAdvisory } from './trafficText'
import {
  DENSITY_AMBER,
  DENSITY_DANGER,
  type AdviseRequest,
  type Fix,
  type Language,
  type Layout,
  type Metrics,
  type SafetyPlan,
  type Scenario,
  type Vec2,
} from '../shared/types'

export const PLAN_LANGUAGES: { id: Language; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
]

export function adviseRequest(
  layout: Layout,
  scenario: Scenario,
  before: Metrics,
  language: Language,
  tested?: { fix: Fix; after: Metrics },
): AdviseRequest {
  return tested ? { layout, scenario, before, after: tested.after, fix: tested.fix, language } : { layout, scenario, before, language }
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const LANGS: Language[] = ['en', 'hi', 'mr', 'gu', 'ta', 'bn']

/** A SafetyPlan from the API reply, or null if it is not one. Bad lines are dropped, not fatal. */
export function parsePlan(json: unknown): SafetyPlan | null {
  if (!json || typeof json !== 'object') return null
  const o = json as Record<string, unknown>
  if (!isText(o.summary)) return null
  const lines = (v: unknown) => (Array.isArray(v) ? v.filter(isText) : [])
  const spots = Array.isArray(o.volunteerSpots)
    ? o.volunteerSpots.filter((s): s is { p: Vec2; note: string } => {
        const p = (s as { p?: Record<string, unknown> })?.p
        return !!p && isNum(p.x) && isNum(p.y) && isText((s as { note?: unknown }).note)
      })
    : []
  return {
    language: LANGS.includes(o.language as Language) ? (o.language as Language) : 'en',
    summary: o.summary,
    changes: lines(o.changes),
    volunteerSpots: spots.map((s) => ({ p: { x: s.p.x, y: s.p.y }, note: s.note })),
    announcements: lines(o.announcements),
    model: isText(o.model) ? o.model : 'unknown',
    // Event-plan texts (task C11), kept for the print pack when the reply has them.
    ...(isText(o.guestMessage) ? { guestMessage: o.guestMessage } : {}),
    ...(isText(o.residentMessage) ? { residentMessage: o.residentMessage } : {}),
    ...(texts(o.signTexts).length ? { signTexts: texts(o.signTexts) } : {}),
    ...(texts(o.postCards).length ? { postCards: texts(o.postCards) } : {}),
    // Traffic advisory and slot messages (task C15), shown on the traffic and slots screens.
    ...(isText(o.trafficAdvisory) ? { trafficAdvisory: o.trafficAdvisory } : {}),
    ...(slotTexts(o.slotMessages).length ? { slotMessages: slotTexts(o.slotMessages) } : {}),
  }
}

/** `{ fromMin, text }` rows with both filled in; other rows are dropped. */
function slotTexts(v: unknown): { fromMin: number; text: string }[] {
  if (!Array.isArray(v)) return []
  return v.flatMap((r) => {
    const row = r as { fromMin?: unknown; text?: unknown } | null
    return row && isNum(row.fromMin) && isText(row.text) ? [{ fromMin: row.fromMin, text: row.text }] : []
  })
}

/** `{ id, text }` rows with both filled in; other rows are dropped. */
function texts(v: unknown): { id: string; text: string }[] {
  if (!Array.isArray(v)) return []
  return v.flatMap((r) => {
    const row = r as { id?: unknown; text?: unknown } | null
    return row && isText(row.id) && isText(row.text) ? [{ id: row.id, text: row.text }] : []
  })
}

export function modelLabel(model: string): string {
  if (model === 'fallback' || model === 'local') return 'template plan from the simulator numbers (no AI model)'
  if (model.startsWith('adaption:')) return `${model.slice('adaption:'.length)} (Adaption)`
  return model
}

const one = (v: number) => String(Math.round(v * 10) / 10)

const TEXT = {
  en: {
    atCap: '8 or more (the model\'s limit)',
    peak: (pd: string, min: string) => `Crowding peaks at ${pd} people/m² at spot 1 on the map, ${min} min after the start.`,
    danger: (m: string) => ` Some area stays at crush risk (${DENSITY_DANGER} people/m² or more) for ${m} min.`,
    jam: (m: string, d: string) => ` Cars queue for up to ${m} m and lose ${d} min on average.`,
    fix: (desc: string) => `${desc} (tested in the simulator).`,
    split: 'Use separate gates for entry and exit, so the two streams of people do not meet.',
    batches: 'When spot 1 fills up, let people in through the gate in batches.',
    dropoff: 'Move the car drop-off away from the gate, so cars do not stop where people walk.',
    exits: 'Keep every exit open, and keep stalls and vehicles away from it.',
    spotPeak: 'Busiest spot: keep people moving and hold new arrivals when it fills up.',
    spotGate: (l: string) => `At ${l}: keep people moving in one direction.`,
    ann: [
      'There is time for everyone. Please walk slowly and do not push.',
      'After the gate, please keep moving. Do not stop at the entrance.',
      'Please hold children by the hand and keep elderly people with you.',
    ],
  },
  hi: {
    atCap: '8 या ज़्यादा (मॉडल की सीमा)',
    peak: (pd: string, min: string) => `सबसे ज़्यादा भीड़ नक्शे पर जगह 1 पर ${pd} लोग/m² तक पहुँचती है, शुरुआत के ${min} मिनट बाद।`,
    danger: (m: string) => ` किसी जगह पर ${m} मिनट तक दबने का खतरा (${DENSITY_DANGER} लोग/m² या अधिक) रहता है।`,
    jam: (m: string, d: string) => ` गाड़ियों की कतार ${m} मीटर तक लगती है और औसतन ${d} मिनट की देरी होती है।`,
    fix: (desc: string) => `${desc} (सिमुलेशन में जाँचा गया)।`,
    split: 'आने और जाने के लिए अलग-अलग द्वार रखें, ताकि लोगों की दोनों धाराएँ आपस में न टकराएँ।',
    batches: 'जब जगह 1 भर जाए, तो लोगों को द्वार से टोलियों में अंदर आने दें।',
    dropoff: 'गाड़ियों का ड्रॉप-ऑफ़ द्वार से दूर ले जाएँ, ताकि गाड़ियाँ वहाँ न रुकें जहाँ लोग चलते हैं।',
    exits: 'हर निकास खुला रखें, और उसके आगे दुकानें या गाड़ियाँ न लगने दें।',
    spotPeak: 'सबसे भीड़ वाली जगह: लोगों को चलते रहने दें, और भर जाने पर नए लोगों को रोकें।',
    spotGate: (l: string) => `${l} पर: लोगों को एक ही दिशा में चलते रहने दें।`,
    ann: [
      'सबके लिए पर्याप्त समय है। कृपया धीरे चलें और धक्का न दें।',
      'द्वार के बाद कृपया आगे बढ़ते रहें। प्रवेश पर न रुकें।',
      'कृपया बच्चों का हाथ पकड़े रखें और बुज़ुर्गों को अपने साथ रखें।',
    ],
  },
}

// ---------------------------------------------------------------- event plan texts (C11)
// Same templates as ai/advisor/event_texts.py, so the offline plan and the server's fallback read the same.

/** '19:00' + 20 min -> '19:20'. Without a start time: '+20 min'. */
export function clockAt(start: string | undefined, atMin: number): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(start ?? '')
  if (!m) return `+${Math.round(atMin)} min`
  const total = (((Number(m[1]) * 60 + Number(m[2]) + Math.round(atMin)) % 1440) + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const EVENT_TEXT = {
  en: {
    guestStart: (event: string, venue: string, start: string) => `${event} at ${venue}, from ${start}.`,
    guestGate: (gate: string) => ` Please come in by the ${gate}.`,
    guestWalkGate: (gate: string) => ` On foot from the bus stop? Use the ${gate}.`,
    guestLots: (lots: string) => ` Cars: park in ${lots}.`,
    guestFull: (lot: string, time: string) => ` ${lot} is usually full by ${time}.`,
    guestOverflow: (n: number) => ` About ${n} cars will not find a space inside, so please share a ride or come on a two-wheeler.`,
    guestTwoWheelers: (lot: string) => ` Two-wheelers: park in ${lot}.`,
    guestSafety: ' Please keep children with you and follow the volunteers.',
    resStart: (event: string, start: string) => `Dear residents: ${event} starts at ${start}.`,
    resRoads: (roads: string, t0: string, t1: string) => ` Please keep the ${roads} clear for guest cars from ${t0} to ${t1}.`,
    resNoParking: (places: string) => ` Please do not park near the ${places}.`,
    dropoff: 'drop-off',
    resBusy: (t0: string, t1: string) => ` Inside roads are busiest from ${t0} to ${t1}.`,
    resLots: (lots: string) => ` Guest cars will use ${lots}.`,
    and: ' and ',
    then: ', then ',
    cardTime: (t0: string, t1: string) => `${t0} to ${t1}`,
    sign: { parking: (label: string) => label, exit: () => 'Exit', 'drop-off': () => 'Drop-off', 'no-parking': () => 'No parking', event: (label: string) => label },
  },
  hi: {
    guestStart: (event: string, venue: string, start: string) => `${event}, ${venue} में, ${start} से।`,
    guestGate: (gate: string) => ` कृपया ${gate} से अंदर आएँ।`,
    guestWalkGate: (gate: string) => ` बस स्टॉप से पैदल आ रहे हैं? ${gate} का उपयोग करें।`,
    guestLots: (lots: string) => ` गाड़ियाँ: ${lots} में पार्क करें।`,
    guestFull: (lot: string, time: string) => ` ${lot} आमतौर पर ${time} तक भर जाती है।`,
    guestOverflow: (n: number) => ` लगभग ${n} गाड़ियों को अंदर जगह नहीं मिलेगी, इसलिए कृपया साथ मिलकर एक गाड़ी में या दोपहिया पर आएँ।`,
    guestTwoWheelers: (lot: string) => ` दोपहिया: ${lot} में पार्क करें।`,
    guestSafety: ' कृपया बच्चों को साथ रखें और स्वयंसेवकों की बात मानें।',
    resStart: (event: string, start: string) => `प्रिय निवासियों: ${event} ${start} पर शुरू होगा।`,
    resRoads: (roads: string, t0: string, t1: string) => ` कृपया ${t0} से ${t1} तक ${roads} मेहमानों की गाड़ियों के लिए खाली रखें।`,
    resNoParking: (places: string) => ` कृपया ${places} के पास गाड़ी न खड़ी करें।`,
    dropoff: 'ड्रॉप-ऑफ़',
    resBusy: (t0: string, t1: string) => ` अंदर की सड़कें ${t0} से ${t1} तक सबसे व्यस्त रहेंगी।`,
    resLots: (lots: string) => ` मेहमानों की गाड़ियाँ ${lots} में खड़ी होंगी।`,
    and: ' और ',
    then: ', फिर ',
    cardTime: (t0: string, t1: string) => `${t0} से ${t1}`,
    sign: {
      parking: (label: string) => `पार्किंग ${label.split(' ').pop() ?? ''}`.trim(),
      exit: () => 'निकास',
      'drop-off': () => 'ड्रॉप-ऑफ़',
      'no-parking': () => 'नो पार्किंग',
      event: () => 'कार्यक्रम स्थल',
    },
  },
}

const clip = (text: string, limit: number) => {
  if (text.length <= limit) return text
  const cut = text.slice(0, limit)
  const end = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('।'))
  return end > limit / 2 ? cut.slice(0, end + 1) : cut.trimEnd()
}

/** Guest message, resident notice, banner texts and volunteer cards from the event plan's numbers alone. */
export function eventPlanTexts(
  req: AdviseRequest,
  language: 'en' | 'hi',
): Pick<SafetyPlan, 'guestMessage' | 'residentMessage' | 'signTexts' | 'postCards'> {
  const plan = req.eventPlan
  if (!plan) return {}
  const t = EVENT_TEXT[language]
  const { scenario, layout } = req
  const start = scenario.startClock
  const gates = layout.elements.filter((e) => e.kind === 'gate')
  const onFoot = (e: { label?: string }) => (e.label ?? '').toLowerCase().includes('foot')
  // Never send guests to the gate the run flags for crush risk while another gate is left (B23).
  const flagged = flaggedGate(layout, req.before)
  const open = gates.filter((g) => g !== flagged).length ? gates.filter((g) => g !== flagged) : gates
  const carGate = open.find((g) => !onFoot(g)) ?? open[0]
  const walkGate = open.find((g) => g !== carGate && onFoot(g))
  const label = (e: { label?: string; id: string }) => (e.label || e.id).replace(' (on foot)', '')
  const lots = [...plan.parking].sort((a, b) => a.fillOrder - b.fillOrder)
  const arrive0 = clockAt(start, scenario.arrivalStartMin)
  const arrive1 = clockAt(start, scenario.arrivalEndMin)

  let guest = t.guestStart(scenario.name, layout.name.replace(' (made-up)', ''), arrive0)
  if (carGate) guest += t.guestGate(label(carGate))
  if (walkGate) guest += t.guestWalkGate(label(walkGate))
  if (lots.length) {
    guest += t.guestLots(lots.map((p) => `${p.label} (${p.capacity})`).join(t.then))
    const full = lots.find((p) => p.fullAtMin !== undefined)
    if (full) guest += t.guestFull(full.label, clockAt(start, full.fullAtMin!))
  }
  if (plan.overflowCars > 0) guest += t.guestOverflow(plan.overflowCars)
  if (lots.length && scenario.twoWheelers > 0) guest += t.guestTwoWheelers(lots[lots.length - 1].label)
  guest += t.guestSafety

  const service = [...new Set(layout.roads.segments.filter((s) => s.kind === 'service').map((s) => s.name || s.id))].sort()
  let resident = t.resStart(scenario.name, arrive0)
  if (service.length) resident += t.resRoads(service.join(t.and), arrive0, arrive1)
  const places = [...gates.slice(0, 1).map(label), ...(layout.elements.some((e) => e.kind === 'dropoff') ? [t.dropoff] : [])]
  if (places.length) resident += t.resNoParking(places.join(t.and))
  resident += t.resBusy(arrive0, arrive1)
  if (lots.length) resident += t.resLots(lots.map((p) => p.label).join(t.and))

  const cleared = Math.max(0, ...plan.timeline.map((i) => i.untilMin ?? i.atMin))
  const window = t.cardTime(arrive0, clockAt(start, Math.max(scenario.arrivalEndMin, cleared)))
  return {
    // Everyone-leaves runs and back-tests have no guests to invite (B23).
    ...(isExitRun(scenario) ? {} : { guestMessage: clip(guest, 700) }),
    residentMessage: clip(resident, 500),
    signTexts: plan.signs.map((s) => ({ id: s.id, text: (t.sign[s.kind] ?? ((l: string) => l))(s.label).split(/\s+/).slice(0, 4).join(' ') })),
    postCards: plan.posts.map((p) => ({ id: p.id, text: `${p.duty}\n${window}` })),
  }
}

// Hindi wording of the traffic advisory and slot messages (C15). The English ones are lane B's, in trafficText.ts.
const TRAFFIC_HI = {
  head: (event: string, t0: string, t1: string) => `यातायात सूचना: ${event}, ${t0} से ${t1} तक।`,
  marked: (names: string, what: string) => (names ? `${names} (नक्शे पर चिह्नित ${what})` : `नक्शे पर चिह्नित ${what}`),
  closed: (x: string) => `वाहनों के लिए बंद: ${x}।`,
  oneWay: (x: string) => `एकतरफ़ा: ${x}।`,
  diversion: (label: string, x: string) => `${label}: ${x} से जाएँ।`,
  noParking: (x: string) => `${x} पर पार्किंग न करें।`,
  remote: (label: string, on: string, n: number) =>
    `${label} में गाड़ी खड़ी करें${on ? ` (${on} पर)` : ''}, जहाँ मुख्य सड़क इलाके में आती है; वहाँ से कार्यक्रम स्थल तक हर ${n} मिनट में शटल चलेगी।`,
  ambulance: (x: string) => `एम्बुलेंस का रास्ता हर समय खाली रखें: ${x}।`,
  foot: 'पैदल आने वाले फ़ुटपाथ पर चलें और स्वयंसेवकों के निर्देश मानें।',
  slotWhen: (event: string, t0: string, t1: string) => `${event}: कृपया ${t0} से ${t1} के बीच आएँ।`,
  slotGate: (gate: string) => `${gate} से अंदर आएँ।`,
  slotLot: (lot: string) => `गाड़ी से आ रहे हैं तो ${lot} में पार्क करें।`,
  slotWhy: 'अपने समय पर आने से गेट पर किसी को देर तक इंतज़ार नहीं करना पड़ेगा।',
}

/** Road names for segment ids, each once, in order, joined with "और"; '' if none has a name. */
function namedHi(layout: Layout, ids: string[]): string {
  const names = [...new Set(ids.map((id) => layout.roads.segments.find((s) => s.id === id)?.name).filter((x): x is string => !!x))]
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} और ${names[names.length - 1]}`
}

/** Traffic advisory and slot messages from the request alone (task C15): lane B's English, or Hindi. */
export function trafficTexts(req: AdviseRequest, language: 'en' | 'hi'): Pick<SafetyPlan, 'trafficAdvisory' | 'slotMessages'> {
  const { layout, scenario } = req
  const out: Pick<SafetyPlan, 'trafficAdvisory' | 'slotMessages'> = {}
  const plan = req.trafficPlan
  if (plan) {
    if (language === 'en') out.trafficAdvisory = trafficAdvisory(plan, layout, scenario)
    else {
      const t = TRAFFIC_HI
      const marked = (ids: string[], what: string) => t.marked(namedHi(layout, ids), what)
      const lines = [t.head(scenario.name, clockAt(scenario.startClock, Math.max(0, scenario.arrivalStartMin - 30)), clockAt(scenario.startClock, scenario.durationMin))]
      if (plan.closedSegments.length) lines.push(t.closed(marked(plan.closedSegments, 'हिस्से')))
      for (const w of plan.oneWay.slice(0, 3)) lines.push(t.oneWay(marked([w.segmentId], 'दिशा')))
      for (const d of plan.diversions) lines.push(t.diversion(d.label, marked(d.via, 'रास्ता')))
      if (plan.noParking.length) lines.push(t.noParking(marked(plan.noParking, 'हिस्से')))
      const rp = plan.remoteParking
      if (rp) {
        const at = layout.roads.segments.filter((s) => s.from === rp.nodeId || s.to === rp.nodeId).map((s) => s.id)
        lines.push(t.remote(rp.label, namedHi(layout, at), rp.shuttleEveryMin))
      }
      if (plan.emergencyRoute.length) lines.push(t.ambulance(marked(plan.emergencyRoute, 'रास्ता')))
      lines.push(t.foot)
      let text = lines.join(' ')
      if (text.length > 900) text = text.slice(0, 899).replace(/\s+\S*$/, '') + '…'
      out.trafficAdvisory = text
    }
  }
  if (req.slots?.length) {
    out.slotMessages = req.slots.map((slot) => {
      if (language === 'en') return { fromMin: slot.fromMin, text: slotMessage(slot, layout, scenario) }
      const label = (id: string | undefined, fallback: string) => layout.elements.find((e) => e.id === id)?.label || fallback
      const t = TRAFFIC_HI
      const text = [
        t.slotWhen(scenario.name, clockAt(scenario.startClock, slot.fromMin), clockAt(scenario.startClock, slot.toMin)),
        t.slotGate(label(slot.gateId, 'गेट')),
        slot.lotId ? t.slotLot(label(slot.lotId, 'पार्किंग')) : '',
        t.slotWhy,
      ]
        .filter(Boolean)
        .join(' ')
        .slice(0, 300)
      return { fromMin: slot.fromMin, text }
    })
  }
  return out
}

/** Template plan from the numbers alone, in English or Hindi (other languages get English). */
export function localPlan(req: AdviseRequest): SafetyPlan {
  const language = req.language === 'hi' ? 'hi' : 'en'
  const t = TEXT[language]
  const m = req.before
  const gates = req.layout.elements.filter((e) => e.kind === 'gate' && e.points.length > 0)
  const dropoffs = req.layout.elements.filter((e) => e.kind === 'dropoff')

  let summary = t.peak(m.peakDensity >= MAX_PER_M2 - 0.05 ? t.atCap : one(m.peakDensity), String(Math.round(m.peakDensityAtSec / 60)))
  if (m.minutesAboveDanger > 0) summary += t.danger(String(Math.round(m.minutesAboveDanger)))
  if (m.maxJamLengthM > 0) summary += t.jam(Math.round(m.maxJamLengthM).toLocaleString('en-IN'), one(m.avgCarDelayMin))

  const changes: string[] = []
  if (req.fix) changes.push(t.fix(req.fix.description))
  if (m.peakDensity >= DENSITY_DANGER && gates.some((g) => (g.role ?? 'both') === 'both')) changes.push(t.split)
  if (m.peakDensity >= DENSITY_AMBER) changes.push(t.batches)
  if (m.maxJamLengthM >= 200 && dropoffs.length) changes.push(t.dropoff)
  changes.push(t.exits)

  const spots = [{ p: { ...m.peakDensityAt }, note: t.spotPeak }]
  for (const g of gates.slice(0, 4)) {
    const p = { x: g.points.reduce((s, q) => s + q.x, 0) / g.points.length, y: g.points.reduce((s, q) => s + q.y, 0) / g.points.length }
    spots.push({ p, note: t.spotGate(g.label || g.id) })
  }

  return {
    language,
    summary,
    changes: changes.slice(0, 5),
    volunteerSpots: spots,
    announcements: [...t.ann],
    model: 'local',
    ...eventPlanTexts(req, language),
    ...trafficTexts(req, language),
  }
}
