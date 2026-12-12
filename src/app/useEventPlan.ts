import { useEffect, useMemo, useState } from 'react'
import type { EventPlan, Fix, Layout, Scenario, SimResult } from '../shared/types'
import * as sim from '../sim'
import { mockEventPlan } from './eventPlanFixture'

type Build = (layout: Layout, scenario: Scenario, result: SimResult, opts?: { safeLimit?: number | null; safeLimitRange?: { low: number; high: number }; fix?: Fix }) => EventPlan
type SafeLimit = (layout: Layout, scenario: Scenario) => Promise<{ people: number; runs: number; range?: { low: number; high: number } }>

// Lane A's buildEventPlan (A18) and safeLimitInWorker (A14) are used as soon as src/sim exports them;
// until then the screen shows the app's mock plan, labelled as such.
const exported = sim as unknown as Record<string, unknown>
const build = exported['buildEventPlan'] as Build | undefined
const safeLimitInWorker = exported['safeLimitInWorker'] as SafeLimit | undefined

export function useEventPlan(layout: Layout, scenario: Scenario, result: SimResult | null, fix?: Fix) {
  const [limit, setLimit] = useState<{ result: SimResult; people: number; range?: { low: number; high: number } } | null>(null)

  useEffect(() => {
    if (!result || !safeLimitInWorker) return
    let live = true
    safeLimitInWorker(layout, scenario)
      .then((r) => live && setLimit({ result, people: r.people, range: r.range }))
      .catch(() => {})
    return () => {
      live = false
    }
    // Only a new run starts a new check; layout and scenario belong to that run.
  }, [result])

  const safeLimit = limit && limit.result === result ? limit.people : null
  const safeLimitRange = limit && limit.result === result ? limit.range : undefined
  const plan = useMemo(() => {
    if (!result) return null
    return build ? build(layout, scenario, result, { safeLimit, safeLimitRange, fix }) : { ...mockEventPlan(layout, scenario, result), safeLimit }
  }, [layout, scenario, result, safeLimit, safeLimitRange, fix])

  return { plan, mock: !build, checking: !!safeLimitInWorker && safeLimit === null }
}
