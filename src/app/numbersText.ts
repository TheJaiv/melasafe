// "How we got this" (B19): the arithmetic, range, assumptions and sources behind each headline number. Pure, tested. (Not howWeKnow.ts: Windows would clash it with HowWeKnow.tsx.)
import { MAX_PER_M2 } from '../sim/crowd'
import { OPEN_GROUND_COST } from '../sim/grid'
import { spawnShares } from '../sim/shares'
import { DEFAULT_DROPOFF_SHARE } from '../sim/traffic'
import { DENSITY_DANGER, type Layout, type Metrics, type RunRange, type Scenario, type Vec2 } from '../shared/types'

/** People per minute through each metre of a gate (Green Guide), as in src/sim/grid.ts. */
export const GATE_FLOW_PER_M_PER_MIN = 82
/** Share of a car's parking space a two-wheeler takes, as in src/sim/traffic.ts. */
const TWO_WHEELER_SPACE = 0.3
/** People on one two-wheeler, as in src/sim/traffic.ts. */
const TWO_WHEELER_PEOPLE = 2
/** Comfortable standing density for planning, people per m². */
const COMFORTABLE_PER_M2 = 2
/** A rush brings this share of people in the middle fifth of the window (src/sim/crowd.ts, arrivalTimes). */
const RUSH_SHARE = 0.6
const RUSH_PART = 0.2

const n = (v: number) => Math.round(v).toLocaleString('en-IN')
const pct = (v: number) => `${Math.round(v * 100)}%`

/** Peak density as text. At the model's ceiling the true peak is unknown, so never "8.0". */
export function peakText(peak: number): string {
  return peak >= MAX_PER_M2 - 0.05 ? `${MAX_PER_M2} or more (model limit)` : peak.toFixed(1)
}

export function peopleArithmetic(s: Scenario): string {
  const total = s.walkers + s.cars * s.peoplePerCar + s.twoWheelers * TWO_WHEELER_PEOPLE
  return (
    `${n(s.walkers)} on foot + ${n(s.cars)} cars × ${s.peoplePerCar} people + ` +
    `${n(s.twoWheelers)} two-wheelers × ${TWO_WHEELER_PEOPLE} people = ${n(total)} people`
  )
}

/** People on foot arriving a minute at the busiest time; null when everyone starts inside (exit-all). */
function busiestPerMin(s: Scenario): number | null {
  if (s.mode === 'exit-all') return null
  const window = Math.max(1, s.arrivalEndMin - s.arrivalStartMin)
  return s.mode === 'rush' ? (s.walkers * RUSH_SHARE) / (window * RUSH_PART) : s.walkers / window
}

/** Busiest arrivals on foot, a minute. Null when everyone starts inside (exit-all). */
export function arrivalArithmetic(s: Scenario): string | null {
  const rate = busiestPerMin(s)
  if (rate === null) return null
  const window = Math.max(1, s.arrivalEndMin - s.arrivalStartMin)
  if (s.mode === 'rush') {
    return (
      `Arrivals on foot: ${pct(RUSH_SHARE)} of ${n(s.walkers)} come in the busiest ${n(window * RUSH_PART)} minutes ` +
      `of the ${n(window)}-minute window = ${n(rate)} a minute.`
    )
  }
  return `Arrivals on foot: ${n(s.walkers)} spread over ${n(window)} minutes = ${n(rate)} a minute.`
}

/** Where people are let in at a set rate (darshan), how fast its queue grows at the busiest time. */
export function queueArithmetic(layout: Layout, s: Scenario): string[] {
  const rate = busiestPerMin(s)
  if (rate === null) return []
  return layout.elements
    .filter((t) => t.kind === 'target' && t.throughputPerMin)
    .map((t) => {
      const name = t.label || 'Where people go'
      const head = `${name} lets in ${n(t.throughputPerMin!)} a minute (an assumption). At the busiest, ${n(rate)} a minute arrive on foot`
      const grows = Math.round(rate) - Math.round(t.throughputPerMin!)
      return grows > 0 ? `${head}, so its queue grows by at least ${n(grows)} a minute.` : `${head}, so it keeps up.`
    })
}

const length = (pts: Vec2[]) => pts.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0)
const area = (pts: Vec2[]) =>
  Math.abs(pts.reduce((a, p, i) => a + p.x * pts[(i + 1) % pts.length].y - pts[(i + 1) % pts.length].x * p.y, 0)) / 2
const round1 = (v: number) => String(Math.round(v * 10) / 10)

/** "Main steps: 4 m × 82 people per minute per metre = 328 a minute." for each gate. */
export function gateArithmetic(layout: Layout): string[] {
  return layout.elements
    .filter((e) => e.kind === 'gate')
    .map((g) => {
      const w = g.width ?? length(g.points)
      const role = g.role === 'exit' ? ' (way out only)' : ''
      return `${g.label || 'Gate'}${role}: ${round1(w)} m × ${GATE_FLOW_PER_M_PER_MIN} people per minute per metre = ${n(w * GATE_FLOW_PER_M_PER_MIN)} a minute.`
    })
}

/** What each place people go to holds, comfortable and at crush risk. */
export function areaArithmetic(layout: Layout): string[] {
  return layout.elements
    .filter((e) => e.kind === 'target' && e.points.length >= 3)
    .map((t) => {
      const a = area(t.points)
      return (
        `${t.label || 'Where people go'}: ${n(a)} m² × ${COMFORTABLE_PER_M2} people per m² (comfortable) = ${n(a * COMFORTABLE_PER_M2)}. ` +
        `At ${DENSITY_DANGER} per m² (crush risk) = ${n(a * DENSITY_DANGER)}.`
      )
    })
}

export function crushArithmetic(m: Metrics): string {
  const def = `Crush risk means ${DENSITY_DANGER} or more people per m² in one spot (Fruin; Still).`
  const run =
    m.minutesAboveDanger > 0
      ? `In this run some spot was there for ${n(m.minutesAboveDanger)} minutes`
      : 'In this run no spot got there'
  return `${def} ${run}; the worst was ${peakText(m.peakDensity)} people per m².`
}

const span = (r: { min: number; max: number }) => (Math.round(r.min) === Math.round(r.max) ? n(r.min) : `${n(r.min)} to ${n(r.max)}`)

/** How much the answer moves across runs (A22), or a plain note that this is one run. */
export function rangeText(r: RunRange | undefined): string {
  if (!r) return 'One run only. Runs with another seed or a slightly different crowd can differ by several minutes; the range over 8 runs is not worked out yet.'
  return (
    `Across ${r.runs} runs (4 seeds, and the crowd 20% smaller and larger): crush risk in ${r.crushRuns} of ${r.runs}; ` +
    `${span(r.minutesAboveDanger)} minutes at crush risk; longest car queue ${span(r.maxJamLengthM)} m; ` +
    `clear in ${span(r.timeToClearMin)} minutes.`
  )
}

/** Vehicles that want a parking space against the spaces drawn. */
export function parkingArithmetic(s: Scenario, layout: Layout): string[] {
  const share = s.dropoffShare ?? DEFAULT_DROPOFF_SHARE
  const cars = s.cars * (1 - share)
  const bikes = s.twoWheelers * TWO_WHEELER_SPACE
  const lots = layout.elements.filter((e) => e.kind === 'parking')
  const spaces = lots.reduce((a, l) => a + (l.capacity ?? 0), 0)
  return [
    `Vehicles that want a space: ${n(s.cars)} cars × ${pct(1 - share)} that stay (${pct(share)} drop people off and leave) = ${n(cars)}, ` +
      `plus ${n(s.twoWheelers)} two-wheelers at ${TWO_WHEELER_SPACE} of a car space = ${n(bikes)}. About ${n(cars + bikes)} car spaces.`,
    `Spaces drawn: ${n(spaces)}${lots.length ? ` (${lots.map((l) => `${l.label || 'Parking'} ${n(l.capacity ?? 0)}`).join(', ')})` : ''}.`,
    'Who drops off is decided car by car at random, so the run can differ from this by a few vehicles.',
  ]
}

/** The inputs a number rests on, each changeable in step 2. */
export function assumptions(layout: Layout, s: Scenario): { label: string; value: string }[] {
  const out = [
    { label: 'Crowd size', value: `${n(s.walkers)} on foot, ${n(s.cars)} cars, ${n(s.twoWheelers)} two-wheelers` },
    {
      label: 'Arrival window',
      value:
        s.mode === 'exit-all'
          ? 'everyone inside at the start, leaving'
          : `minute ${n(s.arrivalStartMin)} to ${n(s.arrivalEndMin)}${s.mode === 'rush' ? ', with a rush in the middle' : ''}`,
    },
    {
      label: 'Cars that drop people off and leave',
      value: s.dropoffShare === undefined ? `${pct(DEFAULT_DROPOFF_SHARE)} (default)` : pct(s.dropoffShare),
    },
  ]
  // A35: where people on foot come from, points with one name together (a stadium has many points per metro station).
  if (s.mode !== 'exit-all' && s.walkers > 0) {
    const shares = spawnShares(layout)
    const byName = new Map<string, number>()
    for (const e of layout.elements) if (shares.has(e.id)) byName.set(e.label || 'Unnamed point', (byName.get(e.label || 'Unnamed point') ?? 0) + shares.get(e.id)!)
    if (byName.size > 1) out.push({ label: 'Where people on foot come from', value: [...byName].map(([name, part]) => `${name} ${pct(part)}`).join(', ') })
  }
  for (const t of layout.elements) {
    if (t.kind === 'target' && t.open) out.push({ label: `${t.label || 'Where people go'}: the way in`, value: 'open ground, people can walk in from any side' })
  }
  if (layout.walkways?.length) {
    out.push({
      label: 'The way people walk',
      value: `on roads and paths; a metre across open ground counts as ${OPEN_GROUND_COST}, so people use it when the paths are full or the way round is long (an assumption)`,
    })
  }
  // A36: only for people going in, and only when it is on (new plans; not the demos).
  if (s.spreadToFreeGates && s.mode !== 'exit-all')
    out.push({ label: 'Choosing a gate', value: 'people switch to a less crowded gate when the walk there is shorter than the wait (an assumption)' })
  for (const t of layout.elements) {
    if (t.kind === 'target' && t.throughputPerMin) out.push({ label: `${t.label || 'Where people go'}: let in`, value: `${n(t.throughputPerMin)} a minute` })
  }
  return out
}

/** B47: the same assumptions in Hindi, for the Hindi annexure. Names stay as drawn. */
export function assumptionsInHindi(layout: Layout, s: Scenario): string[] {
  const out = [
    `भीड़ का आकार: ${n(s.walkers)} पैदल, ${n(s.cars)} कारें, ${n(s.twoWheelers)} दोपहिया`,
    `आने का समय: ${
      s.mode === 'exit-all'
        ? 'शुरू में सब अंदर, फिर निकलते हुए'
        : `मिनट ${n(s.arrivalStartMin)} से ${n(s.arrivalEndMin)} तक${s.mode === 'rush' ? ', बीच में भीड़ का रेला' : ''}`
    }`,
    `लोगों को उतारकर चली जाने वाली गाड़ियाँ: ${s.dropoffShare === undefined ? `${pct(DEFAULT_DROPOFF_SHARE)} (मान लिया गया)` : pct(s.dropoffShare)}`,
  ]
  if (s.mode !== 'exit-all' && s.walkers > 0) {
    const shares = spawnShares(layout)
    const byName = new Map<string, number>()
    for (const e of layout.elements) if (shares.has(e.id)) byName.set(e.label || 'बिना नाम की जगह', (byName.get(e.label || 'बिना नाम की जगह') ?? 0) + shares.get(e.id)!)
    if (byName.size > 1) out.push(`पैदल लोग कहाँ से आते हैं: ${[...byName].map(([name, part]) => `${name} ${pct(part)}`).join(', ')}`)
  }
  const place = (t: Layout['elements'][number]) => t.label || 'जहाँ लोग जाते हैं'
  for (const t of layout.elements) if (t.kind === 'target' && t.open) out.push(`${place(t)}, अंदर जाने का रास्ता: खुला मैदान, लोग किसी भी ओर से आ सकते हैं`)
  if (layout.walkways?.length)
    out.push(
      `लोग कैसे चलते हैं: सड़कों और रास्तों पर; खुले मैदान का एक मीटर ${OPEN_GROUND_COST} के बराबर गिना जाता है, इसलिए लोग उसे तब लेते हैं जब रास्ते भरे हों या घूमकर जाना लंबा हो (एक मान्यता)`,
    )
  if (s.spreadToFreeGates && s.mode !== 'exit-all')
    out.push('द्वार चुनना: जब कम भीड़ वाले द्वार तक चलना इंतज़ार से छोटा हो, तो लोग उस द्वार पर चले जाते हैं (एक मान्यता)')
  for (const t of layout.elements) if (t.kind === 'target' && t.throughputPerMin) out.push(`${place(t)}, अंदर जाने की दर: ${n(t.throughputPerMin)} प्रति मिनट`)
  return out
}

/** The sources, in Hindi. The works' names stay as published. */
export const SOURCES_HI = [
  'दबने का जोखिम 5 या अधिक लोग प्रति m² पर: J. Fruin, Pedestrian Planning and Design; G. Keith Still।',
  'द्वार से प्रवाह 82 लोग प्रति मीटर प्रति मिनट: Green Guide (UK Guide to Safety at Sports Grounds)।',
  'भीड़ में चलने की गति: Weidmann (ETH Zürich)।',
  'प्रयोगशाला के आँकड़ों से जाँचा: हमारे द्वार 26 से 46% कम लोग निकालते हैं, और घनी भीड़ में हमारे लोग ज़्यादा तेज़ चलते हैं। दोनों गलतियाँ उलटी दिशा में खींचती हैं, इसलिए सुरक्षित सीमा को एक अनुमान मानें।',
]

export const SOURCES = [
  'Crush risk at 5 people per m² and over: J. Fruin, Pedestrian Planning and Design; G. Keith Still, crowd safety.',
  'Gate flow 82 people per metre a minute: Green Guide (UK Guide to Safety at Sports Grounds).',
  'Walking speed in a crowd: Weidmann (ETH Zürich).',
  'Checked against lab data: our gates pass 26 to 46% fewer people, and our walkers move too fast in dense crowds. The two errors pull opposite ways, so read the safe limit as an estimate.',
]
