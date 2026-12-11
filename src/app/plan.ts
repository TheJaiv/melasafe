// Safety plan helpers (pure, tested): the /api/advise request, checking its reply, and a template plan
// written on this device when the plan service cannot be reached at all. The server has its own
// template (model "fallback"); this one (model "local") covers no network or a missing API.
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
  }
}

export function modelLabel(model: string): string {
  if (model === 'fallback' || model === 'local') return 'template plan from the simulator numbers (no AI model)'
  if (model.startsWith('adaption:')) return `${model.slice('adaption:'.length)} (Adaption)`
  return model
}

const one = (v: number) => String(Math.round(v * 10) / 10)

const TEXT = {
  en: {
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

/** Template plan from the numbers alone, in English or Hindi (other languages get English). */
export function localPlan(req: AdviseRequest): SafetyPlan {
  const language = req.language === 'hi' ? 'hi' : 'en'
  const t = TEXT[language]
  const m = req.before
  const gates = req.layout.elements.filter((e) => e.kind === 'gate' && e.points.length > 0)
  const dropoffs = req.layout.elements.filter((e) => e.kind === 'dropoff')

  let summary = t.peak(one(m.peakDensity), String(Math.round(m.peakDensityAtSec / 60)))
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

  return { language, summary, changes: changes.slice(0, 5), volunteerSpots: spots, announcements: [...t.ann], model: 'local' }
}
