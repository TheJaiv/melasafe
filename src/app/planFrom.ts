import { planPosts } from '../sim/barricades'
import { buildEventPlan } from '../sim/eventPlan'
import type { EventPlan, Fix, LadderStep, Layout, PlanBarricade, Scenario, SimResult } from '../shared/types'
import { forExitRun, isExitRun } from './firstScreens'

export interface PlanParts {
  safeLimit: number | null
  safeLimitRange?: { low: number; high: number }
  ladder?: LadderStep[]
  fix?: Fix
  /** The barricades the simulator kept (A28b), once it has checked them. */
  barricades?: PlanBarricade[]
}

/** The plan the results show, from a run and what the follow-up checks have found so far. Used by the page (`useEventPlan`) and by
 * scripts/demo-results.ts, so a demo's saved plan (B46) is the one the page makes. */
export function planFrom(layout: Layout, scenario: Scenario, result: SimResult, { barricades, ...opts }: PlanParts): EventPlan {
  let made = buildEventPlan(layout, scenario, result, opts)
  // The posts are made again from the barricades that stay.
  if (barricades) made = { ...made, barricades, posts: planPosts(layout, result, made.signs, barricades, scenario, opts.safeLimitRange?.low ?? opts.safeLimit ?? undefined) }
  // Everyone leaves: no banners for people walking in, no "stop entry" duties (B23).
  return isExitRun(scenario) ? forExitRun(made) : made
}
