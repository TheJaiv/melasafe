import { useEffect, useMemo, useState } from 'react'
import type { Layout, Scenario, SimResult, TrafficPlan } from '../shared/types'
import * as sim from '../sim'
import { mockTrafficPlan } from './trafficPlanFixture'

type Find = (layout: Layout, scenario: Scenario) => Promise<TrafficPlan>

// Lane A's findTrafficPlanInWorker (A26) is used as soon as src/sim exports it; until then the screen shows
// the app's mock plan, labelled as such.
const findInWorker = (sim as unknown as Record<string, unknown>)['findTrafficPlanInWorker'] as Find | undefined

/** The traffic plan for a run. The real search costs about 12 runs, so it starts only when `wanted`. */
export function useTrafficPlan(layout: Layout, scenario: Scenario, result: SimResult | null, wanted: boolean) {
  const [found, setFound] = useState<{ result: SimResult; plan: TrafficPlan } | { result: SimResult; error: true } | null>(null)

  useEffect(() => {
    if (!findInWorker || !result || !wanted || found?.result === result) return
    let live = true
    findInWorker(layout, scenario)
      .then((plan) => live && setFound({ result, plan }))
      .catch(() => live && setFound({ result, error: true }))
    return () => {
      live = false
    }
    // A new run (or opening the view) starts a search; layout and scenario belong to that run.
  }, [result, wanted])

  const mockPlan = useMemo(() => (result && !findInWorker ? mockTrafficPlan(layout, result) : null), [layout, result])
  if (!result) return { plan: null, mock: false, searching: false, failed: false }
  if (!findInWorker) return { plan: mockPlan, mock: true, searching: false, failed: false }
  const mine = found?.result === result ? found : null
  return {
    plan: mine && 'plan' in mine ? mine.plan : null,
    mock: false,
    searching: wanted && !mine,
    failed: !!mine && 'error' in mine,
  }
}
