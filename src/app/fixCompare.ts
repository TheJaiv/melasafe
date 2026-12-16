// Fix it wording and the "is it really safer?" rule (pure, tested). AI or search proposes, the full
// simulation verifies: a fix is only called safer when the full run of it passes this rule.
import { DENSITY_AMBER, type FixResult, type Metrics } from '../shared/types'
import { score } from '../sim/score'
import { peakText } from './numbersText'
import { JAM_TIGHT_M, tightCauses } from './tight'

const MAX_PER_M2 = 8 // the simulation never packs more than this into a square metre

/** A fix counts as safer when peak crowding or time at crush risk falls by `minDrop` or more,
 * and everyone does not take more than `maxClearRise` longer to clear. */
export type SaferRule = { minDrop: number; maxClearRise: number }
export const SAFER_RULE: SaferRule = { minDrop: 0.1, maxClearRise: 0.1 }

/** `better`: the fix passes the safer rule but the full run still has a minute or more at crush risk, the line at which the plan
 * says "Not safe" (C16: "Safer" on a fix that still left 40 minutes of crush risk misled). */
export type Verdict = { kind: 'safer' | 'better' | 'small' | 'worse'; text: string }

/** The fix passes the safer rule, whether or not crush risk is gone (for the annexure's recommendation). */
export const passesSaferRule = (v: Verdict) => v.kind === 'safer' || v.kind === 'better'

/** Minutes at crush risk from which a run is "Not safe" (the plan's verdict, src/sim/eventPlan.ts). */
const NOT_SAFE_MIN = 1

const fell = (before: number, after: number, by: number) => before > 0 && after <= before * (1 - by) + 1e-9

/** `extraClearMin`: minutes the fix adds on purpose (a stagger-arrivals fix lets people in later), not counted as slower. */
/** `overflowCars`: cars with no parking in the run of the fix, so "fine" here means what it means for the plan. */
export function verdict(before: Metrics, after: Metrics, rule: SaferRule = SAFER_RULE, extraClearMin = 0, overflowCars = 0): Verdict {
  const pct = Math.round(rule.minDrop * 100)
  if (score(after) >= score(before))
    return {
      kind: 'worse',
      text: 'Not safer: in the full run this layout did no better than yours.',
    }
  const slower = after.timeToClearMin > before.timeToClearMin * (1 + rule.maxClearRise) + extraClearMin
  if (slower)
    return {
      kind: 'small',
      text: `Some gain, but people take more than ${Math.round(rule.maxClearRise * 100)}% longer to clear, so it is not marked safer.`,
    }
  if (fell(before.peakDensity, after.peakDensity, rule.minDrop) || fell(before.minutesAboveDanger, after.minutesAboveDanger, rule.minDrop))
    return after.minutesAboveDanger >= NOT_SAFE_MIN
      ? {
          kind: 'better',
          text: `Better, still not safe: checked with a full run, crowding or time at crush risk falls by ${pct}% or more, but ${Math.round(after.minutesAboveDanger)} min at crush risk remain.`,
        }
      : {
          kind: 'safer',
          text:
            tightCauses(after, overflowCars).length === 0
              ? `Fine with this change: checked with a full run, the crowd stays under ${DENSITY_AMBER} people per m² everywhere.`
              : `Safer: checked with a full run, crowding or time at crush risk falls by ${pct}% or more.`,
        }
  const stuck = after.peakDensity >= MAX_PER_M2 - 0.05
  return {
    kind: 'small',
    text: stuck
      ? `Small gain only. The worst spot is still packed full, so this change is not enough on its own.`
      : `Small gain only: neither crowding nor time at crush risk falls by ${pct}%.`,
  }
}

export type MetricChange = {
  label: string
  text: string
  direction: 'better' | 'worse' | 'same'
}

type Row = {
  label: string
  value: (m: Metrics) => number
  format: (v: number) => string
  unit: string
  same: number
}

const ROWS: Row[] = [
  {
    label: 'Peak crowding',
    value: (m) => m.peakDensity,
    format: peakText,
    unit: 'people/m²',
    same: 0.05,
  },
  {
    label: 'Time at crush risk',
    value: (m) => m.minutesAboveDanger,
    format: (v) => String(Math.round(v)),
    unit: 'min',
    same: 0.5,
  },
  {
    label: 'Longest car queue',
    value: (m) => m.maxJamLengthM,
    format: (v) => String(Math.round(v)),
    unit: 'm',
    same: 1,
  },
  {
    label: 'Average car delay',
    value: (m) => m.avgCarDelayMin,
    format: (v) => v.toFixed(1),
    unit: 'min',
    same: 0.05,
  },
  {
    label: 'Time to clear',
    value: (m) => m.timeToClearMin,
    format: (v) => String(Math.round(v)),
    unit: 'min',
    same: 0.5,
  },
]

/** "peak 6.0 to 2.8 people/m²" style lines; lower is better for every number. */
export function metricChanges(before: Metrics, after: Metrics): MetricChange[] {
  return ROWS.map((r) => {
    const a = r.value(before)
    const b = r.value(after)
    const direction = Math.abs(b - a) < r.same ? 'same' : b < a ? 'better' : 'worse'
    return {
      label: r.label,
      text: `${r.format(a)} to ${r.format(b)} ${r.unit}`,
      direction,
    }
  })
}

const changed = (from: string, to: string) => `${from} → ${to}`
const mins = (v: number) => (v > 0 && v < 1 ? 'under 1' : String(Math.round(v)))

/** What the search's quick run of a fix says, in the number that matters for this event (B48): minutes at crush risk if there are any,
 * else the fullest spot, else the car queue. `before` is the run on screen; null when there is none yet. */
export function quickEstimate(before: Metrics | null, after: Metrics): string {
  const line = !before
    ? `Crush time about ${mins(after.minutesAboveDanger)} min`
    : before.minutesAboveDanger >= 1 || after.minutesAboveDanger >= 1
      ? `Crush time ${changed(mins(before.minutesAboveDanger), mins(after.minutesAboveDanger))} min`
      : before.peakDensity >= DENSITY_AMBER || before.maxJamLengthM < JAM_TIGHT_M
        ? `Fullest spot ${changed(before.peakDensity.toFixed(1), after.peakDensity.toFixed(1))} people per m²`
        : `Car queue ${changed(String(Math.round(before.maxJamLengthM)), String(Math.round(after.maxJamLengthM)))} m`
  return `${line} (quick estimate)`
}

/** A fix that gains less than this is not worth anyone's time, so it is not listed (B48). */
export const MIN_GAIN = 0.1

/** Whether the search's quick run of a fix gains enough to list. The score is nearly all "time to clear" once there is no crush, so
 * there the number that makes the event Tight decides. */
export function worthListing(before: Metrics | null, baseScore: number, f: Pick<FixResult, 'score' | 'metrics'>): boolean {
  if (baseScore > 0 && f.score <= baseScore * (1 - MIN_GAIN)) return true
  if (!before || before.minutesAboveDanger >= 1) return false
  return (
    (before.peakDensity >= DENSITY_AMBER && fell(before.peakDensity, f.metrics.peakDensity, MIN_GAIN)) ||
    (before.maxJamLengthM >= JAM_TIGHT_M && fell(before.maxJamLengthM, f.metrics.maxJamLengthM, MIN_GAIN))
  )
}
