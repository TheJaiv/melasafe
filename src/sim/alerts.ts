import { DEFAULT_SIM_OPTIONS, DENSITY_DANGER, type Layout, type LayoutElement, type Metrics, type Scenario, type SimResult, type Vec2 } from '../shared/types'
import { findHotspots } from './barricades'
import { runSimulation } from './engine'
import { applyHolding, holdingFix } from './fixit'
import { gateWidth } from './flow'
import { expectedPeople } from './safeLimit'
import { centroid, dist, parkingLabel } from './signs'
import type { MinuteSpan, VisitorSummary } from './visitor'

// The alerts an organiser can send on the day (A44), prepared from the run they already did: one for each gate whose surroundings
// get packed, with what each group of visitors should do, and a check of that advice in the simulator. Data, not sentences: the
// words are in src/app/alertText.ts. Design: docs/superpowers/specs/2026-12-16-crowd-alerts-design.md.

/** ok: the advice cuts time at crush risk by a tenth or more (or there is none either way). noGain: no new crush, but no less of the old one. newCrush: it packs
 * another place, so the visitor is told to follow the volunteers instead. */
export type AlertCheck = 'ok' | 'noGain' | 'newCrush' | 'notChecked'

export interface AlertCard {
  /** A slug of the gate's element id, the same after every run of the same layout; "full" for the place being full. */
  id: string
  /** The organiser's label of the gate (or of the full place), '' when there is none. */
  name: string
  at: Vec2
  busy?: MinuteSpan
  /** Not left yet: nothing crowded is expected from this minute on. Absent: no time can be promised. */
  comeAfterMin?: number
  /** On the way: go in by this gate instead ('' when it has no label). Exactly one of `use` and `hold`. */
  use?: string
  /** On the way: wait here and be let in in groups ('' for where people arrive on foot). */
  hold?: string
  /** Here: leave by this gate. Absent: stay where you are. */
  leave?: string
  check: AlertCheck
  /** Minutes at crush risk in the check, without and with the advice. */
  crush?: [number, number]
  /** With `newCrush`: the gate nearest the new crush. */
  newAt?: string
}

const MAX_GATE_CARDS = 3
const MAX_ID = 24
/** A peak this far from the packed gate, and from the old peak, is a new place. */
const NEW_PLACE_M = 20
/** Advice that cuts less than this is no gain: the same bar as "Make it safer" (B48). */
const GAIN = 0.1
/** A bigger crowd takes minutes to run even once, so its cards stay unchecked (BROWSER_CHECKS_MAX_PEOPLE has the same figure). */
const MAX_CHECK_PEOPLE = 20_000

const gatesOf = (layout: Layout): LayoutElement[] => layout.elements.filter((e) => e.kind === 'gate' && e.points.length >= 2)
const nearest = <T>(list: T[], at: Vec2, where: (t: T) => Vec2): T | undefined =>
  list.reduce<T | undefined>((best, t) => (best === undefined || dist(where(t), at) < dist(where(best), at) ? t : best), undefined)

/** Card id by gate element id: what `POST /api/alert` accepts, unique, and never one of the fixed ids. */
export function alertIds(layout: Layout): Map<string, string> {
  const ids = new Map<string, string>()
  const taken = new Set(['full', 'clear'])
  for (const gate of gatesOf(layout)) {
    const slug = gate.id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, MAX_ID) || 'gate'
    let id = slug
    for (let n = 2; taken.has(id); n++) id = `${slug.slice(0, MAX_ID - String(n).length - 1)}-${n}`
    taken.add(id)
    ids.set(gate.id, id)
  }
  return ids
}

/** Where people can wait to be let in: the parking area nearest the gate, else the nearest place they arrive at on foot. */
function holdAt(layout: Layout, at: Vec2): string {
  const lot = nearest(layout.elements.filter((e) => e.kind === 'parking' && e.points.length > 0), at, (e) => centroid(e.points))
  if (lot) return parkingLabel(layout, lot)
  return nearest(layout.elements.filter((e) => e.kind === 'spawn' && e.points.length > 0), at, (e) => e.points[0])?.label ?? ''
}

/** At most 3 gate alerts, busiest first, then "full" when a place fills. `result` needs its frames. Unchecked: see `checkAlerts`. */
export function crowdAlerts(layout: Layout, scenario: Scenario, result: SimResult, summary: VisitorSummary): AlertCard[] {
  if (scenario.mode === 'exit-all') return []
  const gates = gatesOf(layout)
  const packed: LayoutElement[] = []
  for (const spot of findHotspots(result)) {
    const gate = nearest(gates, spot.p, (g) => centroid(g.points))
    if (gate && !packed.includes(gate) && packed.length < MAX_GATE_CARDS) packed.push(gate)
  }
  const ids = alertIds(layout)
  const busy = summary.busy && { fromMin: summary.busy.fromMin, toMin: summary.busy.toMin }
  const calmAgain = summary.quiet.find((q) => q.fromMin > 0)?.fromMin

  const cards = packed.map((gate): AlertCard => {
    const at = centroid(gate.points)
    const free = gates.filter((g) => !packed.includes(g))
    const other = free.filter((g) => g.role !== 'exit').sort((a, b) => gateWidth(b) - gateWidth(a))[0]
    const out = nearest(free.filter((g) => g.role !== 'entry'), at, (g) => centroid(g.points))
    return {
      id: ids.get(gate.id)!,
      name: gate.label ?? '',
      at,
      ...(busy && { busy }),
      ...(calmAgain !== undefined && { comeAfterMin: calmAgain }),
      ...(other ? { use: other.label ?? '' } : { hold: holdAt(layout, at) }),
      ...(out && { leave: out.label ?? '' }),
      check: 'notChecked',
    }
  })

  const full = result.full?.[0]
  if (full) {
    const place = layout.elements.find((e) => e.kind === 'target' && e.points.length > 0 && e.label === full.label)
    if (place) {
      const at = centroid(place.points)
      cards.push({ id: 'full', name: full.label ?? '', at, hold: holdAt(layout, at), check: 'notChecked' })
    }
  }
  return cards
}

/** The cards with their advice tried in the simulator, in fast runs: the packed gate closed to people going in (`use`), or people
 * let in in groups (`hold`, A23). Slow: run it in a worker (alertsInWorker.ts). `safeLimit` sizes the groups where the place has
 * no rate of its own. */
export function checkAlerts(layout: Layout, scenario: Scenario, cards: AlertCard[], safeLimit = 0): AlertCard[] {
  if (expectedPeople(scenario) > MAX_CHECK_PEOPLE) return cards
  const ids = alertIds(layout)
  const gates = gatesOf(layout)
  const run = (l: Layout, s: Scenario): Metrics | null => {
    const result = runSimulation(l, s, { ...DEFAULT_SIM_OPTIONS, fast: true })
    // People who cannot get in make a run look safe: that is no answer.
    return result.warnings?.some((w) => w.includes('no way through')) ? null : result.metrics
  }
  let before: Metrics | null | undefined
  let held: Metrics | null | undefined

  return cards.map((card): AlertCard => {
    const gate = gates.find((g) => ids.get(g.id) === card.id)
    if (!gate) return card
    try {
      before ??= run(layout, scenario)
      let after: Metrics | null
      if (card.use !== undefined) {
        const closed = { ...layout, elements: layout.elements.map((e) => (e.id === gate.id ? { ...e, role: 'exit' as const } : e)) }
        after = run(closed, scenario)
      } else {
        // A large safe number gives a rate faster than the crowd arrives, which holds nobody: try the slowest batches then.
        const fix = holdingFix(layout, scenario, safeLimit) ?? holdingFix(layout, scenario, 0)
        if (held === undefined && fix) held = run(layout, applyHolding(scenario, fix))
        after = held ?? null
      }
      if (!before || !after) return card
      const crush: [number, number] = [Math.round(before.minutesAboveDanger * 10) / 10, Math.round(after.minutesAboveDanger * 10) / 10]
      const moved = (from: Vec2) => dist(after.peakDensityAt, from) > NEW_PLACE_M
      const newPlace = after.peakDensity >= DENSITY_DANGER && moved(card.at) && (before.peakDensity < DENSITY_DANGER || moved(before.peakDensityAt))
      if (newPlace) {
        const by = nearest(gates, after.peakDensityAt, (g) => centroid(g.points))
        return { ...card, check: 'newCrush', crush, newAt: by?.label ?? '' }
      }
      const gained = after.minutesAboveDanger === 0 || after.minutesAboveDanger <= before.minutesAboveDanger * (1 - GAIN)
      return { ...card, check: gained ? 'ok' : 'noGain', crush }
    } catch {
      return card
    }
  })
}
