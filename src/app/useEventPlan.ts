import { useEffect, useMemo, useState } from 'react'
import type { EventPlan, Fix, LadderStep, Layout, Scenario, SimResult } from '../shared/types'
import * as sim from '../sim'
import { startLadder } from '../sim'
import { mockEventPlan } from './eventPlanFixture'
import { forExitRun, isExitRun } from './firstScreens'

type Build = (
  layout: Layout,
  scenario: Scenario,
  result: SimResult,
  opts?: { safeLimit?: number | null; safeLimitRange?: { low: number; high: number }; ladder?: LadderStep[]; fix?: Fix },
) => EventPlan
type SafeLimit = (layout: Layout, scenario: Scenario) => Promise<{ people: number; runs: number; range?: { low: number; high: number } }>

// Lane A's buildEventPlan (A18) and safeLimitInWorker (A14) are used as soon as src/sim exports them;
// until then the screen shows the app's mock plan, labelled as such.
const exported = sim as unknown as Record<string, unknown>
const build = exported['buildEventPlan'] as Build | undefined
const safeLimitInWorker = exported['safeLimitInWorker'] as SafeLimit | undefined

export function useEventPlan(layout: Layout, scenario: Scenario, result: SimResult | null, fix?: Fix) {
  const [limit, setLimit] = useState<{ result: SimResult; people: number; range?: { low: number; high: number } } | null>(null)

  // The run whose safe-limit check is over, either way: "If more come" waits for it, so the verdict is not slowed.
  const [checked, setChecked] = useState<SimResult | null>(null)
  const [ladderFor, setLadderFor] = useState<{ result: SimResult; steps: LadderStep[] } | null>(null)

  useEffect(() => {
    if (!result || !safeLimitInWorker) return
    let live = true
    safeLimitInWorker(layout, scenario)
      .then((r) => live && setLimit({ result, people: r.people, range: r.range }))
      .catch(() => {})
      .finally(() => live && setChecked(result))
    return () => {
      live = false
    }
    // Only a new run starts a new check; layout and scenario belong to that run.
  }, [result])

  const ready = !!result && checked === result
  useEffect(() => {
    if (!result || !ready || !build) return
    let live = true
    const run = startLadder(layout, scenario)
    run.done.then(
      (steps) => live && setLadderFor({ result, steps }),
      () => live && setLadderFor({ result, steps: [] }),
    )
    return () => {
      live = false
      run.cancel()
    }
  }, [result, ready])

  const safeLimit = limit && limit.result === result ? limit.people : null
  const ladder = ladderFor && ladderFor.result === result ? ladderFor.steps : undefined
  const safeLimitRange = limit && limit.result === result ? limit.range : undefined
  const plan = useMemo(() => {
    if (!result) return null
    const made = build ? build(layout, scenario, result, { safeLimit, safeLimitRange, ladder, fix }) : { ...mockEventPlan(layout, scenario, result), safeLimit }
    // Everyone leaves: no banners for people walking in, no "stop entry" duties (B23).
    return isExitRun(scenario) ? forExitRun(made) : made
  }, [layout, scenario, result, safeLimit, safeLimitRange, ladder, fix])

  return { plan, mock: !build, checking: !!safeLimitInWorker && safeLimit === null }
}
