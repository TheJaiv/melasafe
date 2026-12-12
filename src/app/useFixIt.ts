import { useCallback, useEffect, useRef, useState } from 'react'
import type { FixResult, Layout, Scenario, SimResult } from '../shared/types'
import { runInWorker } from '../sim'
import type { FixSearchReply, FixSearchRequest } from './fixSearch.worker'
import { APP_SIM_OPTIONS, inputKey } from './useSimulation'

export type FixSearch =
  | { status: 'idle' }
  | { status: 'searching'; progress: number }
  | { status: 'done'; key: string; baseScore: number; fixes: FixResult[] }
  | { status: 'error'; message: string }

/** The full run of one chosen fix, with playback frames, for the compare view and the verdict. */
export type FixCheck =
  | null
  | { index: number; status: 'running'; progress: number }
  | { index: number; status: 'done'; result: SimResult }
  | { index: number; status: 'error'; message: string }

export function useFixIt() {
  const [search, setSearch] = useState<FixSearch>({ status: 'idle' })
  const [check, setCheck] = useState<FixCheck>(null)
  const worker = useRef<Worker | null>(null)
  const checkId = useRef(0)

  const stop = useCallback(() => {
    worker.current?.terminate()
    worker.current = null
  }, [])

  useEffect(() => stop, [stop])

  const find = useCallback(
    (layout: Layout, scenario: Scenario) => {
      stop()
      checkId.current++
      setCheck(null)
      setSearch({ status: 'searching', progress: 0 })
      const key = inputKey(layout, scenario)
      const w = new Worker(new URL('./fixSearch.worker.ts', import.meta.url), {
        type: 'module',
      })
      worker.current = w
      w.onmessage = (event: MessageEvent<FixSearchReply>) => {
        if (worker.current !== w) return
        const r = event.data
        if (r.type === 'progress')
          setSearch({
            status: 'searching',
            progress: Math.max(0, Math.min(1, r.fraction)),
          })
        else {
          stop()
          setSearch(
            r.type === 'done' ? { status: 'done', key, baseScore: r.baseScore, fixes: r.fixes } : { status: 'error', message: r.message },
          )
        }
      }
      w.onerror = (event) => {
        if (worker.current !== w) return
        stop()
        setSearch({
          status: 'error',
          message: event.message || 'Fix it could not start.',
        })
      }
      w.postMessage({ layout, scenario, k: 3 } satisfies FixSearchRequest)
    },
    [stop],
  )

  const cancel = useCallback(() => {
    stop()
    setSearch({ status: 'idle' })
  }, [stop])

  /** Run one fix in full (with frames) to verify it and play it next to the original. */
  const verify = useCallback(async (index: number, fix: FixResult, scenario: Scenario) => {
    const id = ++checkId.current
    setCheck({ index, status: 'running', progress: 0 })
    try {
      const result = await runInWorker(fix.layout, fix.scenario ?? scenario, APP_SIM_OPTIONS, (p) => {
        if (checkId.current === id)
          setCheck({
            index,
            status: 'running',
            progress: Math.max(0, Math.min(1, p)),
          })
      })
      if (checkId.current === id) setCheck({ index, status: 'done', result })
    } catch (e) {
      if (checkId.current === id)
        setCheck({
          index,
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

  return { search, check, find, cancel, verify, closeCheck, reset }
}

export type FixIt = ReturnType<typeof useFixIt>
