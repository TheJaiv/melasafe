import { useState } from 'react'
import { dismissHint, HINTS, readDismissed } from './hints'
import type { StepId } from './Steps'

function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null // storage blocked
  }
}

/** One line on how to use the step, shown until it is dismissed ("Got it") and remembered in this browser. */
export function FirstRunHint({ step }: { step: StepId }) {
  const [gone, setGone] = useState<StepId[]>(() => readDismissed(store()))
  if (gone.includes(step)) return null
  return (
    <p className="muted small first-run-hint">
      {HINTS[step]}{' '}
      <button type="button" className="link-button" onClick={() => setGone(dismissHint(store(), step))}>
        Got it
      </button>
    </p>
  )
}
