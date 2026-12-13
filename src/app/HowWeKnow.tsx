import type { RunRange } from '../shared/types'
import { rangeText, SOURCES } from './numbersText'
import './howWeGotThis.css'

/** "How we got this" under a headline number (B19): the arithmetic, the range, the assumptions and the sources. */
export function HowWeKnow({
  lines,
  range,
  showRange = true,
  assumptions,
  onEditAssumptions,
  open = false,
}: {
  lines: string[]
  range?: RunRange
  showRange?: boolean
  assumptions?: { label: string; value: string }[]
  onEditAssumptions?: () => void
  /** On its own page it starts open. */
  open?: boolean
}) {
  return (
    <details className="how" open={open}>
      <summary>How we got this</summary>
      <ul className="how-lines">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
        {showRange && <li>{rangeText(range)}</li>}
      </ul>
      {assumptions && assumptions.length > 0 && (
        <>
          <p className="how-head">Rests on these assumptions</p>
          <ul className="how-lines">
            {assumptions.map((a) => (
              <li key={a.label}>
                {a.label}: {a.value}
              </li>
            ))}
          </ul>
          {onEditAssumptions && (
            <button type="button" className="link-button" onClick={onEditAssumptions}>
              Change them in Your event
            </button>
          )}
        </>
      )}
      <p className="how-head">Sources</p>
      <ul className="how-lines muted">
        {SOURCES.map((s) => (
          <li key={s}>{s}</li>
        ))}
        <li>
          How the model compares with published measurements: <a href="/validation">validation</a>.
        </li>
      </ul>
    </details>
  )
}
