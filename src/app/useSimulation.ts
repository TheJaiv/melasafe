import { useCallback, useRef, useState } from 'react'
import { DEFAULT_SIM_OPTIONS, type Layout, type Scenario, type SimOptions, type SimResult } from '../shared/types'
import { runInWorker } from '../sim'

/** One playback frame every 10 s instead of 2 s: the Pushkar demo drops from 55 MB to 11 MB of frames
 * (phones), the metrics stay the same, and playback glides between frames. */
export const APP_SIM_OPTIONS: SimOptions = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 10 }

export type SimState =
  | { status: 'idle' }
  | { status: 'running'; progress: number }
  | { status: 'done'; result: SimResult; inputKey: string }
  | { status: 'error'; message: string }

/** Same layout + scenario give the same key, so the Run step can tell when a result is out of date. */
export function inputKey(layout: Layout, scenario: Scenario): string {
  // The start time only labels clock times; it does not change the run.
  return JSON.stringify([layout, { ...scenario, startClock: undefined }])
}

export function useSimulation() {
  const [state, setState] = useState<SimState>({ status: 'idle' })
  const runId = useRef(0)

  const run = useCallback(async (layout: Layout, scenario: Scenario) => {
    const id = ++runId.current
    const key = inputKey(layout, scenario)
    setState({ status: 'running', progress: 0 })
    try {
      const result = await runInWorker(layout, scenario, APP_SIM_OPTIONS, (p) => {
        if (runId.current === id) setState({ status: 'running', progress: Math.max(0, Math.min(1, p)) })
      })
      if (runId.current === id) setState({ status: 'done', result, inputKey: key })
    } catch (e) {
      if (runId.current === id) setState({ status: 'error', message: e instanceof Error ? e.message : String(e) })
    }
  }, [])

  const cancel = useCallback(() => {
    runId.current++
    setState({ status: 'idle' })
  }, [])

  return { state, run, cancel }
}
