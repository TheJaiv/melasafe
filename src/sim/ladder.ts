import type { LadderStep, Layout, Scenario, Vec2 } from '../shared/types'
import { runSimulation } from './engine'
import { nameNear } from './eventPlan'
import { shareJobs, type RunJob } from './pool'
import { expectedPeople, scaleScenario } from './safeLimit'

// "If more come" (task A29): the same event with 1, 1.5, 2 and 3 times the expected crowd, a few seeds
// each, so the officer sees a margin and not only "safe" or "not safe".

const FAST = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true }
export const LADDER_FACTORS = [1, 1.5, 2, 3]
/** Runs per rung, each with its own seed: 4, not the 8 of `simulateRange`, so the ladder stays quick. */
export const LADDER_RUNS = 4

export interface LadderJob {
  factor: number
  /** Which of the rung's runs, from 0: the seed is the scenario's plus this. */
  k: number
}

export interface LadderRun {
  minutesAboveDanger: number
  firstDanger?: { tSec: number; at: Vec2 }
}

const scaled = (scenario: Scenario, factor: number) => (factor === 1 ? scenario : scaleScenario(scenario, factor))

export function ladderRun(layout: Layout, scenario: Scenario, { factor, k }: LadderJob): LadderRun {
  let firstDanger: LadderRun['firstDanger']
  const { metrics } = runSimulation(layout, { ...scaled(scenario, factor), seed: scenario.seed + k }, FAST, undefined, (first) => {
    firstDanger = first
  })
  return { minutesAboveDanger: metrics.minutesAboveDanger, ...(firstDanger && { firstDanger }) }
}

/** "the sanctum", as the verdict line says it. */
function placeWords(layout: Layout, p: Vec2): string {
  const name = nameNear(layout, p)
  return name.startsWith('the ') ? name : `the ${name.charAt(0).toLowerCase()}${name.slice(1)}`
}

/** One rung from its runs. A run counts as a crush run at 1 minute or more at crush risk, the same test as
 * the plan's verdict; when and where it starts come from the earliest of those runs. */
export function ladderStep(layout: Layout, scenario: Scenario, factor: number, runs: LadderRun[]): LadderStep {
  const crushing = runs.filter((r) => r.minutesAboveDanger >= 1)
  const first = crushing
    .flatMap((r) => (r.firstDanger ? [r.firstDanger] : []))
    .sort((a, b) => a.tSec - b.tSec)[0]
  const minutes = runs.map((r) => r.minutesAboveDanger)
  return {
    factor,
    people: expectedPeople(scaled(scenario, factor)),
    runs: runs.length,
    crushRuns: crushing.length,
    minutesAboveDanger: { min: Math.min(...minutes), max: Math.max(...minutes) },
    ...(first && { firstCrushAtMin: Math.round(first.tSec / 6) / 10, where: placeWords(layout, first.at) }),
  }
}

/** Every run of the ladder, the biggest crowds first: they take longest. */
function jobsFor(factors: number[], runs: number): LadderJob[] {
  return [...factors].sort((a, b) => b - a).flatMap((factor) => Array.from({ length: runs }, (_, k) => ({ factor, k })))
}

function stepsFrom(layout: Layout, scenario: Scenario, factors: number[], jobs: LadderJob[], results: LadderRun[]): LadderStep[] {
  return factors.map((factor) =>
    ladderStep(layout, scenario, factor, results.filter((_, i) => jobs[i].factor === factor)),
  )
}

/** The ladder, one run after another. For scripts and tests; the app uses `startLadder`. */
export function crowdLadder(layout: Layout, scenario: Scenario, factors = LADDER_FACTORS, runs = LADDER_RUNS): LadderStep[] {
  const jobs = jobsFor(factors, runs)
  return stepsFrom(layout, scenario, factors, jobs, jobs.map((job) => ladderRun(layout, scenario, job)))
}

/** `crowdLadder` with the runs shared between `workers` workers; same answer. `onProgress` gets 0 to 1. */
export async function searchLadder(
  layout: Layout,
  scenario: Scenario,
  workers: number,
  run: RunJob<LadderJob, LadderRun>,
  onProgress?: (fraction: number) => void,
  factors = LADDER_FACTORS,
  runs = LADDER_RUNS,
): Promise<LadderStep[]> {
  const jobs = jobsFor(factors, runs)
  const results = await shareJobs(jobs, jobs.map((job) => job.factor), workers, run, onProgress)
  return stepsFrom(layout, scenario, factors, jobs, results)
}
