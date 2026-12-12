// A28b: the simulator's barricade check (lane A's verifyBarricades) off the main thread. A few fast runs.
import { verifyBarricades } from '../sim/barricades'
import type { Layout, PlanBarricade, Scenario } from '../shared/types'

export type BarricadeCheckRequest = { layout: Layout; scenario: Scenario; barricades: PlanBarricade[] }
export type BarricadeCheckReply = { ok: true; barricades: PlanBarricade[] } | { ok: false }

self.onmessage = (event: MessageEvent<BarricadeCheckRequest>) => {
  const { layout, scenario, barricades } = event.data
  try {
    self.postMessage({ ok: true, barricades: verifyBarricades(layout, scenario, barricades) } satisfies BarricadeCheckReply)
  } catch {
    self.postMessage({ ok: false } satisfies BarricadeCheckReply)
  }
}
