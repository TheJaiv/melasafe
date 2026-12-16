// B35: changes offered at /check besides the Fix it search, which often has nothing to try on a drawing with no walls or
// gates. Each is only an idea here: MakeSafer runs it in full, and fixCompare.ts says whether it is safer.
import { DENSITY_AMBER, type Fix, type FixKind, type FixResult, type Layout, type Metrics, type Scenario } from '../../shared/types'
import { applyHolding, applyStagger, holdingFix, staggerFix } from '../../sim/fixit'
import { peakPerMin } from '../../sim/flow'
import { expectedPeople, scaleScenario } from '../../sim/safeLimit'

const count = (v: number) => v.toLocaleString('en-IN')

// Not run yet: the full check fills the numbers that are shown.
const NOT_RUN: Metrics = { peakDensity: 0, minutesAboveDanger: 0, maxJamLengthM: 0, avgCarDelayMin: 0, timeToClearMin: 0, peakDensityAt: { x: 0, y: 0 }, peakDensityAtSec: 0 }
const toCheck = (fix: Fix, layout: Layout, event?: Scenario): FixResult => ({ fix, layout, metrics: NOT_RUN, score: 0, ...(event ? { scenario: event } : {}) })

const hours = (min: number) => (min < 90 ? `${Math.round(min)} minutes` : `${Math.round((min / 60) * 2) / 2} hours`)
/** Aim a little under the line, since the estimate is rough. The full check says whether it is enough. */
const AIM_PER_M2 = 0.8 * DENSITY_AMBER

/** For a crowd that fits but packs (B48): the same people, arriving evenly. A rush is spread over the hours already planned; an even
 * flow needs longer, by as much as the fullest spot is too full, twice as long at the most. Null when it is not crowded. */
export function spreadIdea(layout: Layout, scenario: Scenario, peakDensity: number): FixResult | null {
  const planned = scenario.arrivalEndMin - scenario.arrivalStartMin
  if (scenario.mode === 'exit-all' || planned <= 0 || peakDensity < DENSITY_AMBER) return null
  const rush = scenario.mode === 'rush'
  const window = rush ? planned : Math.ceil((planned * Math.min(2, peakDensity / AIM_PER_M2)) / 5) * 5
  const fix: Fix = {
    kind: 'stagger-arrivals',
    targetId: 'arrivals',
    params: { window, mode: 'normal' },
    description: rush
      ? `Let people in steadily over the ${hours(planned)}, by time slots, instead of most of them within ${Math.max(1, Math.round(planned * 0.2))} minutes`
      : `Let people in over ${hours(window)}, by time slots, instead of ${hours(planned)}`,
  }
  return toCheck(fix, layout, applyStagger(scenario, fix))
}

/** The search's changes without the ones `own` already offers: it sizes its staggered entry and its pen from its own limit, so their
 * words can differ by half an hour. Told apart by what they are; the cap is a `holding-area` with no batches. */
export function notAlreadyOffered(own: FixResult[], found: FixResult[]): FixResult[] {
  const sort = ({ fix }: FixResult) => (fix.kind === 'holding-area' ? (fix.params.size ? 'pen' : 'cap') : fix.kind === 'stagger-arrivals' ? 'stagger' : `${fix.kind} ${fix.description}`)
  const have = new Set(own.map(sort))
  return found.filter((f) => !have.has(sort(f)))
}

/** `limit`: the safe number for this layout and arrival time, or null while it is not known. `theirQueue`: the queue rate
 * was typed by the person; the example's is our assumption, and nobody should be told to change that. `peakDensity`: the fullest spot of
 * a run with no minute at crush risk, when that is what makes it Tight. */
export function ownIdeas(layout: Layout, scenario: Scenario, limit: number | null, theirQueue = true, peakDensity = 0): FixResult[] {
  const idea = (kind: FixKind, targetId: string, description: string, changed: Layout, event?: Scenario) => toCheck({ kind, targetId, params: {}, description }, changed, event)
  const ideas: FixResult[] = []

  const target = layout.elements.find((e) => e.kind === 'target' && e.throughputPerMin)
  if (theirQueue && target?.throughputPerMin) {
    const now = target.throughputPerMin
    const need = Math.ceil(peakPerMin(scenario) / 10) * 10
    if (need > now) {
      const faster = { ...layout, elements: layout.elements.map((e) => (e === target ? { ...e, throughputPerMin: need } : e)) }
      ideas.push(idea('meter-entry', target.id, `Open enough counters or doors to let in ${count(need)} a minute instead of ${count(now)}`, faster))
    }
  }

  const spread = spreadIdea(layout, scenario, peakDensity)
  if (spread) ideas.push(spread)
  else if (limit) {
    // The Full planner's two ways to let the same people in without a crush (B48); both need the safe number for their size.
    const stagger = staggerFix(layout, scenario, limit)
    if (stagger) ideas.push(toCheck(stagger, layout, applyStagger(scenario, stagger)))
    const pen = holdingFix(layout, scenario, limit)
    if (pen) ideas.push(toCheck(pen, layout, applyHolding(scenario, pen)))
  }

  const people = expectedPeople(scenario)
  const cap = limit ? Math.floor(limit / (limit < 1000 ? 10 : 100)) * (limit < 1000 ? 10 : 100) : 0
  if (cap > 0 && cap < people) {
    ideas.push(
      idea('holding-area', 'arrivals', `Let in no more than ${count(cap)} people in this time, by pass or registration`, layout, scaleScenario(scenario, cap / people)),
    )
  }
  return ideas
}
