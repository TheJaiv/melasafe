// A44: the alert cards' simulator check off the main thread. Two or more fast runs.
import type { Layout, Scenario } from '../shared/types'
import { checkAlerts, type AlertCard } from './alerts'

export type AlertRequest = { layout: Layout; scenario: Scenario; cards: AlertCard[]; safeLimit?: number }
export type AlertReply = { ok: true; cards: AlertCard[] } | { ok: false }

self.onmessage = (event: MessageEvent<AlertRequest>) => {
  const { layout, scenario, cards, safeLimit } = event.data
  try {
    self.postMessage({ ok: true, cards: checkAlerts(layout, scenario, cards, safeLimit) } satisfies AlertReply)
  } catch {
    self.postMessage({ ok: false } satisfies AlertReply)
  }
}
