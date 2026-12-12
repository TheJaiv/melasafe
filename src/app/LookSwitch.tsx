import { useState } from 'react'
import { DarkSwitch } from './DarkSwitch'
import { getLook, setLook, type Look } from './look'

/** "Look" on /status: switch between the new look and the classic one (this browser only). */
export function LookSwitch() {
  const [look, set] = useState<Look>(getLook)
  const pick = (l: Look) => {
    setLook(l)
    set(l)
  }
  return (
    <section className="look-switch">
      <h2>Look</h2>
      <p className="status-muted">The classic look is the default. The new look is a try-out; the choice is saved in this browser only.</p>
      <div className="row" role="group" aria-label="Look">
        <button type="button" className={look === 'classic' ? 'tool tool-on' : 'tool'} aria-pressed={look === 'classic'} onClick={() => pick('classic')}>
          Classic look
        </button>
        <button type="button" className={look === 'new' ? 'tool tool-on' : 'tool'} aria-pressed={look === 'new'} onClick={() => pick('new')}>
          New look
        </button>
      </div>
      <p>
        <DarkSwitch />
      </p>
    </section>
  )
}
