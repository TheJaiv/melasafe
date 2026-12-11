import { useCallback, useRef, useState } from 'react'
import { DEFAULT_SIM_OPTIONS, type Layout, type Scenario, type SimOptions, type SimResult } from '../shared/types'
import { simulate } from '../sim'

/** One playback frame every 10 s instead of 2 s: the Pushkar demo drops from 55 MB to 11 MB of frames
 * (phones), the metrics stay the same, and playback glides between frames. */
export const APP_SIM_OPTIONS: SimOptions = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 10 }

type RunInWorker = (layout: Layout, scenario: Scenario, options: SimOptions, onProgress?: (fraction: number) => void) => Promise<SimResult>

// runInWorker.ts arrives with task A05. A glob finds it when it exists and is empty
// before that, so the app builds either way and switches to the worker by itself.
const workerModules = import.meta.glob<{ runInWorker?: RunInWorker }>('../sim/runInWorker.ts')

async function loadRunner(): Promise<RunInWorker | null> {
  const load = Object.values(workerModules)[0]
  if (!load) return null
  try {
    return (await load()).runInWorker ?? null
  } catch {
    return null
  }
}

export type SimState =
  | { status: 'idle' }
  | { status: 'running'; progress: number }
  | { status: 'done'; result: SimResult; inputKey: string; worker: boolean }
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
      const runner = await loadRunner()
      let result: SimResult
      if (runner) {
        result = await runner(layout, scenario, APP_SIM_OPTIONS, (p) => {
          if (runId.current === id) setState({ status: 'running', progress: Math.max(0, Math.min(1, p)) })
        })
      } else {
        // No worker yet: run on this thread after letting the progress bar paint.
        await new Promise((r) => setTimeout(r, 50))
        result = simulate(layout, scenario, APP_SIM_OPTIONS)
      }
      if (runId.current === id) setState({ status: 'done', result, inputKey: key, worker: !!runner })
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
