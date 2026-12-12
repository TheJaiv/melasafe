// A28b: run the barricade check in a worker, and keep its note only when it tells the reader something.
import type { Layout, PlanBarricade, Scenario } from '../shared/types'
import type { BarricadeCheckReply, BarricadeCheckRequest } from './barricadeCheck.worker'
import { UPDATED_MESSAGE } from '../sim/workerError'

const MINUTES_NOTE = / Checked in the simulator: with these in place the crowd spends (\d+) minutes? at crush risk, against (\d+) minutes? without\./
const DENSITY_NOTE = / Checked in the simulator: with these in place the busiest spot reaches ([\d.]+) people per m², against ([\d.]+) without\./

/** Drops the "Checked in the simulator" note when both runs give the same answer (DECISIONS 10:10, A28b): on Pushkar both
 * sit at the model's ceiling, and "99 minutes against 99 without" or "0.7 against 0.7" reads as "barricades do nothing". */
export function quietNote(b: PlanBarricade): PlanBarricade {
  for (const [note, gap] of [[MINUTES_NOTE, 1], [DENSITY_NOTE, 0.1]] as const) {
    const m = note.exec(b.reason)
    if (m && Math.abs(Number(m[1]) - Number(m[2])) < gap) return { ...b, reason: b.reason.replace(note, '') }
  }
  return b
}

/** The barricades the simulator keeps (any kind whose run is worse is dropped), checked in a worker. */
export function checkBarricadesInWorker(layout: Layout, scenario: Scenario, barricades: PlanBarricade[]): { done: Promise<PlanBarricade[]>; cancel: () => void } {
  const worker = new Worker(new URL('./barricadeCheck.worker.ts', import.meta.url), { type: 'module' })
  const done = new Promise<PlanBarricade[]>((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<BarricadeCheckReply>) => {
      worker.terminate()
      if (event.data.ok) resolve(event.data.barricades.map(quietNote))
      else reject(new Error('The barricade check failed.'))
    }
    worker.onerror = () => {
      worker.terminate()
      reject(new Error(UPDATED_MESSAGE))
    }
  })
  worker.postMessage({ layout, scenario, barricades } satisfies BarricadeCheckRequest)
  return { done, cancel: () => worker.terminate() }
}
