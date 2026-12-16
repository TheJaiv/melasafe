import type { Layout, Scenario } from '../shared/types'
import { runSimulation } from './engine'
import type { RunJob } from './pool'
import { TWO_WHEELER_PEOPLE } from './traffic'

// The first number an organiser or the police ask for: how many people this
// layout holds at once without any place reaching crush-risk density.

const F_MIN = 0.05
const F_MAX = 4
const MAX_RUNS = 7
const FAST = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true }

/** Everyone the scenario brings: walkers plus people in cars and on two-wheelers, counted the way traffic.ts counts them. */
export function expectedPeople(scenario: Scenario): number {
  const picksUp = scenario.mode === 'exit-all' // cars wait for people instead of unloading them
  const byVehicle = picksUp ? 0 : scenario.cars * scenario.peoplePerCar + scenario.twoWheelers * TWO_WHEELER_PEOPLE
  return scenario.walkers + byVehicle
}

/** The scenario with walkers, cars and two-wheelers all multiplied by `f`. */
export function scaleScenario(scenario: Scenario, f: number): Scenario {
  const scale = (n: number) => Math.round(n * f)
  return { ...scenario, walkers: scale(scenario.walkers), cars: scale(scenario.cars), twoWheelers: scale(scenario.twoWheelers) }
}

export interface SafeLimit {
  people: number
  runs: number
  /** The limit as the spread over three seeds (A28), rounded: nearest 100, or nearest 10 under 1,000. Show this, not `people`. */
  range?: { low: number; high: number }
}

/** Nearest 100, or nearest 10 under 1,000, so a model's limit never looks exact. */
export function roundLimit(n: number): number {
  if (n < 1000) return Math.round(n / 10) * 10
  return Math.round(n / 100) * 100
}

const EXTRA_SEEDS = 2
const BRACKET = 1.5 // an extra seed only searches this far either side of the first answer
const BRACKET_STEPS = 3

/** One question of the search: is `f` times the crowd safe, with this seed? */
export interface LimitRun {
  seed: number
  f: number
}

type Ask = (run: LimitRun) => boolean

export const isSafe = (layout: Layout, scenario: Scenario, { seed, f }: LimitRun): boolean =>
  runSimulation(layout, { ...scaleScenario(scenario, f), seed }, { ...FAST, stopAtDanger: true }).metrics.minutesAboveDanger === 0

/** Binary search (in log steps) for the largest scale factor f in [0.05, 4] that is safe. Null when f = 0.05 is already unsafe: then the
 * layout itself is the problem. */
function firstSearch(seed: number, ask: Ask): number | null {
  if (!ask({ seed, f: F_MIN })) return null
  let lo = F_MIN
  let hi = F_MAX
  for (let step = 1; step < MAX_RUNS; step++) {
    const mid = Math.sqrt(lo * hi)
    if (ask({ seed, f: mid })) lo = mid
    else hi = mid
  }
  return lo
}

/** Another seed's answer, searched for near the first one. */
function nearby(seed: number, first: number, ask: Ask): number {
  let a = Math.max(F_MIN, first / BRACKET)
  let b = Math.min(F_MAX, first * BRACKET)
  if (!ask({ seed, f: a })) return a
  if (ask({ seed, f: b })) return b
  for (let step = 0; step < BRACKET_STEPS; step++) {
    const mid = Math.sqrt(a * b)
    if (ask({ seed, f: mid })) a = mid
    else b = mid
  }
  return a
}

const extraSeeds = (scenario: Scenario) => Array.from({ length: EXTRA_SEEDS }, (_, k) => scenario.seed + k + 1)

/** The whole search, one question after another. `range` is the lowest and highest answer of the three seeds. */
function limitFrom(scenario: Scenario, ask: Ask): SafeLimit {
  let runs = 0
  const counted: Ask = (run) => {
    runs++
    return ask(run)
  }
  const first = firstSearch(scenario.seed, counted)
  if (first === null) return { people: 0, runs, range: { low: 0, high: 0 } }
  const factors = [first, ...extraSeeds(scenario).map((seed) => nearby(seed, first, counted))]
  const people = factors.map((f) => expectedPeople(scaleScenario(scenario, f)))
  return {
    people: people[0],
    runs,
    range: { low: roundLimit(Math.min(...people)), high: roundLimit(Math.max(...people)) },
  }
}

/**
 * The largest crowd, at the scenario's own pace, whose fast run spends no time at or above the danger density, and how far that
 * moves over three seeds. 0 when even a twentieth of the crowd is unsafe. One run after another, for scripts and tests; the app uses
 * `startSafeLimit`.
 */
export function safeLimit(layout: Layout, scenario: Scenario): SafeLimit {
  return limitFrom(scenario, (run) => isSafe(layout, scenario, run))
}

// ---------------------------------------------------------------- the same search on several workers (A40)

type Answers = Map<string, boolean>
const keyOf = ({ seed, f }: LimitRun) => `${seed} ${f}`

/** Thrown by a search that gets to a question with no answer yet. */
class Unanswered {
  readonly run: LimitRun
  constructor(run: LimitRun) {
    this.run = run
  }
}

const askFrom =
  (answers: Answers): Ask =>
  (run) => {
    const answer = answers.get(keyOf(run))
    if (answer === undefined) throw new Unanswered(run)
    return answer
  }

function openQuestion(search: () => unknown): LimitRun[] {
  try {
    search()
    return []
  } catch (e) {
    if (e instanceof Unanswered) return [e.run]
    throw e
  }
}

/** The questions the search must have answered next: one for the first seed, then one for each extra seed. None: it is finished. */
function openQuestions(scenario: Scenario, answers: Answers): LimitRun[] {
  const ask = askFrom(answers)
  const open = openQuestion(() => firstSearch(scenario.seed, ask))
  if (open.length > 0) return open
  const first = firstSearch(scenario.seed, ask)
  return first === null ? [] : extraSeeds(scenario).flatMap((seed) => openQuestion(() => nearby(seed, first, ask)))
}

const LOOK_AHEAD = 3 // answers to guess, so at most this many questions past the open ones

/** What a free worker should run: an open question nobody is on, else one that may follow, the nearest ones first. */
function nextRun(scenario: Scenario, answers: Answers, busy: Set<string>): LimitRun | undefined {
  let guesses: Answers[] = [answers]
  for (let ahead = 0; ahead <= LOOK_AHEAD; ahead++) {
    const open = guesses.map((g) => openQuestions(scenario, g))
    const free = open.flat().find((run) => !busy.has(keyOf(run)))
    if (free) return free
    guesses = guesses.flatMap((g, i) => open[i].flatMap((run) => [true, false].map((answer) => new Map(g).set(keyOf(run), answer))))
  }
  return undefined
}

/** `safeLimit` with its runs shared between `workers` workers. While the open questions are being run, free workers start on the ones
 * that may follow, whichever way they come out. The answer is worked out from the same questions in the same order, so it is the same
 * number; with one worker it is the same search. Resolves as soon as the last question is answered, with guesses perhaps still running. */
export function searchSafeLimit(scenario: Scenario, workers: number, run: RunJob<LimitRun, boolean>): Promise<SafeLimit> {
  return new Promise((resolve, reject) => {
    const answers: Answers = new Map()
    const busy = new Set<string>()
    let over = false
    const work = async (worker: number): Promise<void> => {
      while (!over) {
        const job = nextRun(scenario, answers, busy)
        if (!job) return void idle.push(worker)
        busy.add(keyOf(job))
        const safe = await run(worker, job, () => {})
        busy.delete(keyOf(job))
        answers.set(keyOf(job), safe)
        if (over) return
        if (openQuestions(scenario, answers).length === 0) {
          over = true
          return resolve(limitFrom(scenario, askFrom(answers)))
        }
        for (const other of idle.splice(0)) start(other)
      }
    }
    const idle: number[] = []
    const start = (worker: number) =>
      void work(worker).catch((e: unknown) => {
        over = true
        reject(e)
      })
    for (let w = 0; w < Math.max(1, workers); w++) start(w)
  })
}
