import { useEffect, useMemo, useState } from 'react'
import type { EventPlan, Fix, LadderStep, Layout, PlanBarricade, Scenario, SimResult } from '../shared/types'
import * as sim from '../sim'
import { expectedPeople, planPosts, startLadder } from '../sim'
import { checkBarricadesInWorker } from './barricadeCheck'
import { mockEventPlan } from './eventPlanFixture'
import { forExitRun, isExitRun } from './firstScreens'
import { reachOf } from './results/reach'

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

/** Above this many people the follow-up checks (the safe limit, "If more come" and the barricade check) are each 7 to 16 more full
 * runs, many minutes of work in the browser, so they are skipped. The Chinnaswamy back-test (40,000 people) is the case;
 * its own ranges are on /validation. */
export const BROWSER_CHECKS_MAX_PEOPLE = 20000

export function useEventPlan(layout: Layout, scenario: Scenario, run: SimResult | null, fix?: Fix) {
  // B45: a run most people never got into makes no plan, so there is no verdict, safe number or paper to show from it, and none of
  // the follow-up runs below start.
  const result = run && reachOf(run, scenario).level === 'none' ? null : run
  const tooBig = expectedPeople(scenario) > BROWSER_CHECKS_MAX_PEOPLE
  const [limit, setLimit] = useState<{ result: SimResult; people: number; range?: { low: number; high: number } } | null>(null)
  // C16: why the safe-limit check stopped, if it did. Without this the card said "Working it out…" for ever (a tab older than
  // the last deploy cannot load the worker).
  const [limitStopped, setLimitStopped] = useState<{ result: SimResult; message: string } | null>(null)

  // The run whose safe-limit check is over, either way: "If more come" waits for it, so the verdict is not slowed.
  const [checked, setChecked] = useState<SimResult | null>(null)
  const [ladderFor, setLadderFor] = useState<{ result: SimResult; steps: LadderStep[] } | null>(null)

  useEffect(() => {
    if (!result || !safeLimitInWorker) return
    if (tooBig) {
      setChecked(result)
      return
    }
    let live = true
    safeLimitInWorker(layout, scenario)
      .then((r) => live && setLimit({ result, people: r.people, range: r.range }))
      .catch((e: unknown) => live && setLimitStopped({ result, message: e instanceof Error ? e.message : String(e) }))
      .finally(() => live && setChecked(result))
    return () => {
      live = false
    }
    // Only a new run starts a new check; layout and scenario belong to that run.
  }, [result])

  const ready = !!result && checked === result
  useEffect(() => {
    if (!result || !ready || !build) return
    if (tooBig) {
      setLadderFor({ result, steps: [] })
      return
    }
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

  // A28b: once "If more come" is done (so neither slows the other), the simulator checks the barricades (a few fast runs, in a worker) and any kind
  // that makes the run worse is dropped. The posts are made again from the barricades that stay.
  const [barricadesFor, setBarricadesFor] = useState<{ result: SimResult; fix?: Fix; barricades: PlanBarricade[] } | null>(null)
  const ladderDone = !!ladderFor && ladderFor.result === result
  useEffect(() => {
    if (!result || !ladderDone || !build || tooBig) return
    const planned = build(layout, scenario, result, { fix }).barricades
    if (!planned.some((b) => b.kind !== 'block')) return
    let live = true
    const run = checkBarricadesInWorker(layout, scenario, planned)
    run.done.then(
      (barricades) => live && setBarricadesFor({ result, fix, barricades }),
      () => {}, // the check failed: the plan keeps the barricades as drawn
    )
    return () => {
      live = false
      run.cancel()
    }
  }, [result, ladderDone, fix])

  const safeLimit = limit && limit.result === result ? limit.people : null
  const ladder = ladderFor && ladderFor.result === result ? ladderFor.steps : undefined
  const safeLimitRange = limit && limit.result === result ? limit.range : undefined
  const plan = useMemo(() => {
    if (!result) return null
    let made: EventPlan = build ? build(layout, scenario, result, { safeLimit, safeLimitRange, ladder, fix }) : { ...mockEventPlan(layout, scenario, result), safeLimit }
    if (build && barricadesFor && barricadesFor.result === result && barricadesFor.fix === fix) {
      const barricades = barricadesFor.barricades
      made = { ...made, barricades, posts: planPosts(layout, result, made.signs, barricades, scenario, safeLimitRange?.low ?? safeLimit ?? undefined) }
    }
    // Everyone leaves: no banners for people walking in, no "stop entry" duties (B23).
    return isExitRun(scenario) ? forExitRun(made) : made
  }, [layout, scenario, result, safeLimit, safeLimitRange, ladder, fix, barricadesFor])

  const stopped = limitStopped && limitStopped.result === result ? limitStopped.message : null
  return { plan, mock: !build, checking: !!safeLimitInWorker && safeLimit === null && !tooBig && !stopped, stopped }
}
