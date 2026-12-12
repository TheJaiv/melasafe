import { useEffect, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import type { Layout, Scenario, SimResult, TrafficPlan } from '../shared/types'
import { copyText } from './copyText'
import { whatsappUrl } from './printText'
import './printPack.css'
import './traffic.css'
import { TRAFFIC_STYLE } from './TrafficLayer'
import { ambulanceLine, roadNames, trafficAdvisory, trafficRows } from './trafficText'

const MOCK_LINE = 'Mock traffic plan: made in the app from the roads, not tested by the simulator yet.'

/** The plan's parts as lines, for the screen and the printed page. */
export function trafficLists(plan: TrafficPlan, layout: Layout): [string, string[]][] {
  const roads = layout.roads
  const rp = plan.remoteParking
  return (
    [
      ['Closed to vehicles', plan.closedSegments.length ? [roadNames(roads, plan.closedSegments)] : []],
      ['One way', plan.oneWay.map((w) => roadNames(roads, [w.segmentId]))],
      ['Through traffic goes', plan.diversions.map((d) => `${d.label}: by ${roadNames(roads, d.via)}`)],
      ['No parking', plan.noParking.length ? [roadNames(roads, plan.noParking)] : []],
      ['Remote parking', rp ? [`${rp.label} where the main road enters the area (P on the map); shuttle every ${rp.shuttleEveryMin} minutes`] : []],
      ['Ambulance route, keep clear', plan.emergencyRoute.length ? [roadNames(roads, plan.emergencyRoute)] : []],
    ] as [string, string[]][]
  ).filter(([, items]) => items.length > 0)
}

/** The printable traffic advisory page (also offered from the print pack). */
export function TrafficAdvisoryPage({ text, plan, layout, scenario, mock }: { text: string; plan: TrafficPlan; layout: Layout; scenario: Scenario; mock: boolean }) {
  return (
    <section className="pp-page pp-traffic">
      <h1>Traffic advisory</h1>
      <p className="pp-when">
        {scenario.name}, {layout.name}
      </p>
      {mock && <p className="pp-mock">{MOCK_LINE}</p>}
      <p className="pp-traffic-text">{text}</p>
      {trafficLists(plan, layout).map(([title, items]) => (
        <div className="pp-list" key={title}>
          <h2>{title}</h2>
          <ul>
            {items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      ))}
      <p className="pp-foot">Made with MelaSafe. Flags risky spots; does not certify an event as safe.</p>
    </section>
  )
}

/** "Traffic" in the plan step (B21): ambulance time first, before and after, the map key, the advisory. */
export function TrafficPanel({
  plan,
  mock,
  searching,
  failed,
  layout,
  scenario,
  result,
  aiAdvisory,
}: {
  plan: TrafficPlan | null
  mock: boolean
  searching: boolean
  failed: boolean
  layout: Layout
  scenario: Scenario
  result: SimResult
  /** The advisory /api/advise wrote for this run (C15), if any. */
  aiAdvisory?: string
}) {
  const [note, setNote] = useState('')
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    const done = () => {
      document.body.classList.remove('print-pack')
      setPrinting(false)
    }
    window.addEventListener('afterprint', done)
    return () => {
      window.removeEventListener('afterprint', done)
      document.body.classList.remove('print-pack')
    }
  }, [])

  if (searching) return <p className="muted">Working out the traffic plan: about 12 runs with closures, one-way streets and parking…</p>
  if (failed) return <p>The traffic plan could not be worked out for this layout.</p>
  if (!plan) return null

  const text = aiAdvisory || trafficAdvisory(plan, layout, scenario)
  const print = () => {
    flushSync(() => setPrinting(true))
    document.body.classList.add('print-pack')
    window.print()
  }

  return (
    <div className="traffic">
      {mock && (
        <p className="mock-label small">
          <strong>Mock traffic plan:</strong> made in the app from the real roads, not tested by the simulator yet. The numbers with the
          plan come when it is.
        </p>
      )}
      <p className="traffic-headline">{ambulanceLine(plan, layout.roads, result, scenario, mock)}</p>

      <table className="traffic-table">
        <thead>
          <tr>
            <th></th>
            <th>Now</th>
            <th>With this plan</th>
          </tr>
        </thead>
        <tbody>
          {trafficRows(plan, mock).map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td>{r.before}</td>
              <td>{r.after}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="traffic-key" aria-label="Traffic plan on the map">
        {(
          [
            ['emergency', 'Ambulance route, keep clear'],
            ['closed', 'Closed to vehicles'],
            ['diversion', 'Diversion for through traffic'],
            ['noParking', 'No parking'],
          ] as const
        ).map(([role, label]) => {
          const st = TRAFFIC_STYLE[role]
          return (
            <li key={role}>
              <span className="swatch" style={{ borderTop: `${Math.min(st.width, 5)}px ${st.dash ? 'dashed' : 'solid'} ${st.color}` }} aria-hidden="true" />
              {label}
            </li>
          )
        })}
        <li>P: remote parking · Shuttle: shuttle stop</li>
      </ul>

      {trafficLists(plan, layout).map(([title, items]) => (
        <div key={title}>
          <h3 className="plan-section">{title}</h3>
          <ul className="traffic-list">
            {items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      ))}

      <h3 className="plan-section">Traffic advisory</h3>
      <p className="editor-box small traffic-advisory">{text}</p>
      <p className="muted small">{aiAdvisory ? 'Written by the AI from this plan.' : 'Written on this device from the plan, with road names from the map.'}</p>
      <div className="row traffic-actions">
        <button
          type="button"
          className="btn"
          onClick={async () => setNote((await copyText(text)) ? 'Advisory copied.' : 'Could not copy. Select the text above and copy it.')}
        >
          Copy advisory
        </button>
        <a className="btn" href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer">
          Share on WhatsApp
        </a>
        <button type="button" className="btn" onClick={print}>
          Print advisory
        </button>
      </div>
      <p className="muted small" aria-live="polite">
        {note || 'WhatsApp opens with the advisory ready. You pick who gets it; nothing is sent for you.'}
      </p>
      {printing &&
        createPortal(
          <div className="print-root" data-view="traffic">
            <TrafficAdvisoryPage text={text} plan={plan} layout={layout} scenario={scenario} mock={mock} />
          </div>,
          document.body,
        )}
    </div>
  )
}
