import type { Layout, Scenario } from '../shared/types'
import type { AlertCard } from './alerts'
import type { AlertReply, AlertRequest } from './alertWorker'
import { UPDATED_MESSAGE } from './workerError'

/** `checkAlerts` in a worker. After `cancel` the worker is gone and `done` never settles. */
export function checkAlertsInWorker(layout: Layout, scenario: Scenario, cards: AlertCard[], safeLimit?: number): { done: Promise<AlertCard[]>; cancel: () => void } {
  const worker = new Worker(new URL('./alertWorker.ts', import.meta.url), { type: 'module' })
  const done = new Promise<AlertCard[]>((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<AlertReply>) => {
      worker.terminate()
      if (event.data.ok) resolve(event.data.cards)
      else reject(new Error('The alert check failed.'))
    }
    worker.onerror = () => {
      worker.terminate()
      reject(new Error(UPDATED_MESSAGE))
    }
  })
  worker.postMessage({ layout, scenario, cards, safeLimit } satisfies AlertRequest)
  return { done, cancel: () => worker.terminate() }
}
