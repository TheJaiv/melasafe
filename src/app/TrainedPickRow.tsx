import type { ReactNode } from 'react'
import type { TrainedPick } from '../demos/trainedPicks'

// From ai/results.md (C22): the trained model's pick lowered the risk in 84% of runs on 126 held-out venues, 5 random crowds each.
const TESTED = 'In our test its pick lowered the risk in 84% of runs, on 126 venues it had never seen.'
const RESULTS_URL = 'https://github.com/TheJaiv/melasafe/blob/main/ai/results.md'

/** "Our trained model suggests" on a demo's Make it safer page (B43). The pick was made ahead of time on a laptop
 * (C20, src/demos/trainedPicks.json); "Check this" runs it now with the simulator, like any other change. */
export function TrainedPickRow({
  pick,
  canCheck,
  open,
  onCheck,
  children,
}: {
  pick: TrainedPick | null
  /** False until the demo's own run is done. */
  canCheck: boolean
  /** Its check is showing below (running, or its verdict). */
  open: boolean
  onCheck: () => void
  /** The check's progress or verdict, when open. */
  children?: ReactNode
}) {
  if (!pick) return null
  return (
    <div className={open ? 'fix-item fix-open trained-pick' : 'fix-item trained-pick'}>
      {pick.valid && pick.fix ? (
        <p className="fix-desc">
          <strong>Our trained model suggests:</strong> {pick.fix.description}.
        </p>
      ) : (
        <p className="fix-desc">
          <strong>Our trained model’s suggestion does not fit this layout.</strong>
        </p>
      )}
      <p className="muted small">
        Qwen3.5-4B, trained with Adaption on 2,582 examples the simulator checked. Picked ahead of time on a laptop; the simulator checks it now.{' '}
        {TESTED}{' '}
        <a href={RESULTS_URL} target="_blank" rel="noreferrer">
          How we tested
        </a>
      </p>
      {pick.valid && pick.fix && !open && (
        <button type="button" className="btn" disabled={!canCheck} onClick={onCheck}>
          Check this
        </button>
      )}
      {open && children}
    </div>
  )
}
