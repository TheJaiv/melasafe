// B35: changes offered at /check besides the Fix it search, which often has nothing to try on a drawing with no walls or
// gates. Each is only an idea here: MakeSafer runs it in full, and fixCompare.ts says whether it is safer.
import type { FixKind, FixResult, Layout, Scenario } from '../../shared/types'
import { peakPerMin } from '../../sim/flow'
import { expectedPeople, scaleScenario } from '../../sim/safeLimit'

const count = (v: number) => v.toLocaleString('en-IN')

/** `limit`: the safe number for this layout and arrival time, or null while it is not known. `theirQueue`: the queue rate
 * was typed by the person; the example's is our assumption, and nobody should be told to change that. */
export function ownIdeas(layout: Layout, scenario: Scenario, limit: number | null, theirQueue = true): FixResult[] {
  const idea = (kind: FixKind, targetId: string, description: string, changed: Layout, event?: Scenario): FixResult => ({
    fix: { kind, targetId, params: {}, description },
    layout: changed,
    // Not run yet: the full check fills the numbers that are shown.
    metrics: { peakDensity: 0, minutesAboveDanger: 0, maxJamLengthM: 0, avgCarDelayMin: 0, timeToClearMin: 0, peakDensityAt: { x: 0, y: 0 }, peakDensityAtSec: 0 },
    score: 0,
    ...(event ? { scenario: event } : {}),
  })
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

  const people = expectedPeople(scenario)
  const cap = limit ? Math.floor(limit / (limit < 1000 ? 10 : 100)) * (limit < 1000 ? 10 : 100) : 0
  if (cap > 0 && cap < people) {
    ideas.push(
      idea('holding-area', 'arrivals', `Let in no more than ${count(cap)} people in this time, by pass or registration`, layout, scaleScenario(scenario, cap / people)),
    )
  }
  return ideas
}
