import { useCallback, useEffect, useRef, useState } from 'react'
import type { FixResult, Layout, Scenario, SimResult } from '../shared/types'
import { runInWorker, startFixSearch } from '../sim'
import { APP_SIM_OPTIONS, inputKey } from './useSimulation'

export type FixSearch =
  | { status: 'idle' }
  | { status: 'searching'; progress: number }
  | { status: 'done'; key: string; baseScore: number; fixes: FixResult[]; saved?: true }
  | { status: 'error'; message: string }

/** The full run of one chosen fix, with playback frames, for the compare view and the verdict.
 * `index` is its place in the search's list, or PICK_INDEX for the trained model's pick (B43); `fix` is the fix itself. */
export type FixCheck =
  | null
  | { index: number; fix: FixResult; status: 'running'; progress: number }
  | { index: number; fix: FixResult; status: 'done'; result: SimResult }
  | { index: number; fix: FixResult; status: 'error'; message: string }

/** The check's index for our trained model's pick (B43), which is not in the search's list. */
export const PICK_INDEX = -1
/** The check's index for spreading the arrivals of a Tight plan (B48), which is not in it either. */
export const SPREAD_INDEX = -2

export function useFixIt() {
  const [search, setSearch] = useState<FixSearch>({ status: 'idle' })
  const [check, setCheck] = useState<FixCheck>(null)
  const running = useRef<ReturnType<typeof startFixSearch> | null>(null)
  const checkId = useRef(0)

  const stop = useCallback(() => {
    running.current?.cancel()
    running.current = null
  }, [])

  useEffect(() => stop, [stop])

  const find = useCallback(
    (layout: Layout, scenario: Scenario) => {
      stop()
      checkId.current++
      setCheck(null)
      setSearch({ status: 'searching', progress: 0 })
      const key = inputKey(layout, scenario)
      // The search runs on up to four workers (lane A, `startFixSearch`); cancelling stops them all.
      const run = startFixSearch(layout, scenario, 3, (fraction) => {
        if (running.current === run) setSearch({ status: 'searching', progress: Math.max(0, Math.min(1, fraction)) })
      })
      running.current = run
      run.done.then(
        ({ fixes, baseScore }) => {
          if (running.current !== run) return
          running.current = null
          setSearch({ status: 'done', key, baseScore, fixes })
        },
        (error: unknown) => {
          if (running.current !== run) return
          running.current = null
          setSearch({ status: 'error', message: error instanceof Error ? error.message : String(error) })
        },
      )
    },
    [stop],
  )

  /** A demo's saved search (B46), shown until someone searches. */
  const show = useCallback((key: string, baseScore: number, fixes: FixResult[]) => {
    setSearch((now) => (now.status === 'idle' ? { status: 'done', key, baseScore, fixes, saved: true } : now))
  }, [])

  const cancel = useCallback(() => {
    stop()
    setSearch({ status: 'idle' })
  }, [stop])

  /** Run one fix in full (with frames) to verify it and play it next to the original. */
  const verify = useCallback(async (index: number, fix: FixResult, scenario: Scenario) => {
    const id = ++checkId.current
    setCheck({ index, fix, status: 'running', progress: 0 })
    try {
      const result = await runInWorker(fix.layout, fix.scenario ?? scenario, APP_SIM_OPTIONS, (p) => {
        if (checkId.current === id)
          setCheck({
            index,
            fix,
            status: 'running',
            progress: Math.max(0, Math.min(1, p)),
          })
      })
      if (checkId.current === id) setCheck({ index, fix, status: 'done', result })
    } catch (e) {
      if (checkId.current === id)
        setCheck({
          index,
          fix,
          status: 'error',
          message: e instanceof Error ? e.message : String(e),
        })
    }
  }, [])

  const closeCheck = useCallback(() => {
    checkId.current++
    setCheck(null)
  }, [])

  const reset = useCallback(() => {
    stop()
    checkId.current++
    setCheck(null)
    setSearch({ status: 'idle' })
  }, [stop])

  return { search, check, find, show, cancel, verify, closeCheck, reset }
}

export type FixIt = ReturnType<typeof useFixIt>
