import { useState } from 'react'
import type { ArrivalSlot, Layout, Scenario } from '../shared/types'
import { copyText } from './copyText'
import { clockAt } from './scenario'
import './traffic.css'
import { slotMessage } from './trafficText'

/** Arrival slots for a stagger-arrivals fix (B21): each group gets a time window, a gate and a lot, with a message to send. */
export function SlotsPanel({
  slots,
  layout,
  scenario,
  messages,
}: {
  slots: ArrivalSlot[]
  layout: Layout
  scenario: Scenario
  /** Messages /api/advise wrote (C15), by slot start; the on-device text is used for any slot without one. */
  messages?: { fromMin: number; text: string }[]
}) {
  const [copied, setCopied] = useState<{ i: number; ok: boolean } | null>(null)
  if (!slots.length) return null
  const label = (id: string | undefined, fallback: string) => layout.elements.find((e) => e.id === id)?.label || fallback
  return (
    <section>
      <h3 className="plan-section">Arrival slots</h3>
      <p className="muted small">Send each group its own time. Copy a message and paste it into the group’s WhatsApp or SMS.</p>
      <ol className="slots">
        {slots.map((s, i) => {
          const text = messages?.find((m) => m.fromMin === s.fromMin)?.text || slotMessage(s, layout, scenario)
          return (
            <li className="slot" key={s.fromMin}>
              <p className="slot-head">
                {clockAt(scenario.startClock, s.fromMin)} to {clockAt(scenario.startClock, s.toMin)} · {label(s.gateId, 'Gate')}
                {s.lotId ? ` · ${label(s.lotId, 'Parking')}` : ''} · {s.people.toLocaleString('en-IN')} people
              </p>
              <p className="slot-text">{text}</p>
              <button
                type="button"
                className="btn"
                onClick={async () => setCopied({ i, ok: await copyText(text) })}
                aria-describedby={`slot-note-${i}`}
              >
                Copy message
              </button>{' '}
              <span id={`slot-note-${i}`} className="muted small" aria-live="polite">
                {copied?.i === i ? (copied.ok ? 'Copied.' : 'Could not copy; select the text above.') : ''}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
