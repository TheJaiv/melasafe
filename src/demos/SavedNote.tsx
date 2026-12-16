import type { SimState } from '../app/useSimulation'
import type { EventPlan } from '../shared/types'
import { type Recheck, recheckText } from './savedResult'

/** B46: says the demo's result on screen is a saved one, and what the live run made of it. */
export function SavedNote({ state, saved, sim, onRun }: { state: Recheck; saved: EventPlan; sim: SimState; onRun: () => void }) {
  const idle = state === 'running' && (sim.status === 'idle' || sim.status === 'error')
  return (
    <p className="muted" role="status">
      {idle ? (sim.status === 'error' ? recheckText('stopped', saved, null) : 'Saved result, not run on your device yet.') : recheckText(state, saved, sim.status === 'running' ? sim.progress : null)}{' '}
      {idle && (
        <button type="button" className="link-button" onClick={onRun}>
          Run it now
        </button>
      )}
    </p>
  )
}
