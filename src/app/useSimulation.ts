import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_SIM_OPTIONS, type Layout, type Scenario, type SimOptions, type SimResult } from '../shared/types'
import { startRun } from '../sim'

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
  const running = useRef<ReturnType<typeof startRun> | null>(null)

  // A40: the worker is stopped, not only its answer ignored, or old runs slow down the new one.
  const stop = useCallback(() => {
    running.current?.cancel()
    running.current = null
  }, [])

  useEffect(() => stop, [stop])

  const run = useCallback(async (layout: Layout, scenario: Scenario) => {
    stop()
    const key = inputKey(layout, scenario)
    setState({ status: 'running', progress: 0 })
    const now = startRun(layout, scenario, APP_SIM_OPTIONS, (p) => {
      if (running.current === now) setState({ status: 'running', progress: Math.max(0, Math.min(1, p)) })
    })
    running.current = now
    try {
      const result = await now.done
      if (running.current === now) setState({ status: 'done', result, inputKey: key })
    } catch (e) {
      if (running.current === now) setState({ status: 'error', message: e instanceof Error ? e.message : String(e) })
    }
  }, [stop])

  const cancel = useCallback(() => {
    stop()
    setState({ status: 'idle' })
  }, [stop])

  return { state, run, cancel }
}
