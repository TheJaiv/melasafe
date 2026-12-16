import type { Layout, Scenario } from '../shared/types'
import { poolSize, workerPool } from './pool'
import { searchSafeLimit, type LimitRun, type SafeLimit } from './safeLimit'
import type { SafeLimitWorkerRequest } from './safeLimitWorker'

interface Search {
  key: string
  done: Promise<SafeLimit>
  stop: () => void
  users: number
  finished: boolean
}

/** The last search. The plan asks for the limit, and Make it safer needs the same one: the second to ask joins the first. */
let last: Search | null = null

/** `safeLimit` off the main thread, on up to four workers. The same layout and scenario as last time get the same search, running or
 * finished. `cancel` stops the workers once nobody who asked still wants the answer; `done` may then never settle. */
export function startSafeLimit(layout: Layout, scenario: Scenario): { done: Promise<SafeLimit>; cancel: () => void } {
  // The start time only labels clock times; it does not change the run.
  const key = JSON.stringify([layout, { ...scenario, startClock: undefined }])
  const search = last?.key === key ? last : newSearch(key, layout, scenario)
  search.users++
  let wanted = true
  const cancel = () => {
    if (!wanted) return
    wanted = false
    if (--search.users > 0 || search.finished) return
    search.stop()
    if (last === search) last = null
  }
  return { done: search.done, cancel }
}

function newSearch(key: string, layout: Layout, scenario: Scenario): Search {
  const pool = workerPool<LimitRun, boolean>(
    () => new Worker(new URL('./safeLimitWorker.ts', import.meta.url), { type: 'module' }),
    (job) => ({ layout, scenario, job }) satisfies SafeLimitWorkerRequest,
  )
  const search: Search = { key, stop: pool.cancel, users: 0, finished: false, done: searchSafeLimit(scenario, poolSize(), pool.run) }
  last = search
  search.done.then(
    () => {
      search.finished = true
      pool.cancel() // guesses nobody needs any more
    },
    () => {
      pool.cancel()
      if (last === search) last = null // a failed search is tried again
    },
  )
  return search
}
