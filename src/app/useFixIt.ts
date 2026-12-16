import { useCallback, useEffect, useRef, useState } from 'react'
import type { FixResult, Layout, Scenario, SimResult } from '../shared/types'
import { startFixSearch, startRun } from '../sim'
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
  const checking = useRef<ReturnType<typeof startRun> | null>(null)

  const stop = useCallback(() => {
    running.current?.cancel()
    running.current = null
  }, [])

  const stopCheck = useCallback(() => {
    checking.current?.cancel()
    checking.current = null
  }, [])

  useEffect(
    () => () => {
      stop()
      stopCheck()
    },
    [stop, stopCheck],
  )

  const find = useCallback(
    (layout: Layout, scenario: Scenario) => {
      stop()
      stopCheck()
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
    [stop, stopCheck],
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
  const verify = useCallback(
    async (index: number, fix: FixResult, scenario: Scenario) => {
      stopCheck()
      setCheck({ index, fix, status: 'running', progress: 0 })
      const now = startRun(fix.layout, fix.scenario ?? scenario, APP_SIM_OPTIONS, (p) => {
        if (checking.current === now) setCheck({ index, fix, status: 'running', progress: Math.max(0, Math.min(1, p)) })
      })
      checking.current = now
      try {
        const result = await now.done
        if (checking.current === now) setCheck({ index, fix, status: 'done', result })
      } catch (e) {
        if (checking.current === now) setCheck({ index, fix, status: 'error', message: e instanceof Error ? e.message : String(e) })
      }
    },
    [stopCheck],
  )

  const closeCheck = useCallback(() => {
    stopCheck()
    setCheck(null)
  }, [stopCheck])

  const reset = useCallback(() => {
    stop()
    stopCheck()
    setCheck(null)
    setSearch({ status: 'idle' })
  }, [stop, stopCheck])

  return { search, check, find, show, cancel, verify, closeCheck, reset }
}

export type FixIt = ReturnType<typeof useFixIt>
