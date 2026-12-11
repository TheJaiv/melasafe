import { Marker } from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import { toLatLng } from '../shared/geo'
import type { AdviseRequest, Language, LatLng, SafetyPlan, Vec2 } from '../shared/types'
import { useMap } from './MapView'
import { localPlan, modelLabel, parsePlan, PLAN_LANGUAGES } from './plan'

const TIMEOUT_MS = 30_000 // the API answers in 5 to 15 s, or sends its own template after 20 s

export type PlanState =
  { status: 'idle' } | { status: 'loading'; language: Language } | { status: 'done'; plan: SafetyPlan; key: string; offline: boolean }

/** Asks /api/advise for a plan. If the service cannot be reached, shows a template plan made here. */
export function usePlan() {
  const [state, setState] = useState<PlanState>({ status: 'idle' })
  const call = useRef(0)

  async function ask(req: AdviseRequest, key: string) {
    const id = ++call.current
    setState({ status: 'loading', language: req.language })
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    let plan: SafetyPlan | null = null
    try {
      const res = await fetch('/api/advise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
        signal: controller.signal,
      })
      if (res.ok) plan = parsePlan(await res.json())
    } catch {
      // no network, timeout, or no API here (local dev): use the template below
    } finally {
      clearTimeout(timer)
    }
    if (call.current !== id) return
    setState(plan ? { status: 'done', plan, key, offline: false } : { status: 'done', plan: localPlan(req), key, offline: true })
  }

  return { state, ask, clear: () => (call.current++, setState({ status: 'idle' })) }
}

export function PlanPanel({
  ready,
  state,
  stale,
  language,
  onLanguage,
  onAsk,
  onRunFirst,
  running,
}: {
  ready: boolean
  state: PlanState
  stale: boolean
  language: Language
  onLanguage: (l: Language) => void
  onAsk: () => void
  onRunFirst: () => void
  running: boolean
}) {
  const langs = (
    <div className="row lang-toggle" role="group" aria-label="Plan language">
      {PLAN_LANGUAGES.map((l) => (
        <button
          key={l.id}
          type="button"
          lang={l.id}
          className={l.id === language ? 'tool tool-on' : 'tool'}
          aria-pressed={l.id === language}
          onClick={() => onLanguage(l.id)}
        >
          {l.label}
        </button>
      ))}
    </div>
  )

  if (!ready)
    return (
      <div className="plan">
        <p className="small">The plan is written from a run of your layout. Run it first.</p>
        <button type="button" className="btn btn-main" disabled={running} onClick={onRunFirst}>
          {running ? 'Running…' : 'Run simulation'}
        </button>
      </div>
    )

  const loading = state.status === 'loading'
  const plan = state.status === 'done' ? state.plan : null
  return (
    <div className="plan">
      {langs}
      <div className="row">
        <button type="button" className="btn btn-main" disabled={loading} onClick={onAsk}>
          {plan ? 'Write it again' : 'Write the safety plan'}
        </button>
      </div>
      {loading && (
        <p className="muted small" aria-live="polite">
          Writing the plan from the simulation numbers. This takes 5 to 20 seconds…
        </p>
      )}
      {plan && state.status === 'done' && (
        <article className="plan-body" lang={plan.language}>
          {stale && <p className="muted small">The layout, scenario or language changed since this plan. Write it again to update.</p>}
          {state.offline && (
            <p className="mock-label small">
              The plan service could not be reached, so this is a template plan made on this device from the simulator numbers.
            </p>
          )}
          {plan.language !== language && (
            <p className="muted small">This plan is in English: there is no template in the language you picked.</p>
          )}
          <p>{plan.summary}</p>
          {plan.changes.length > 0 && (
            <>
              <h3>{plan.language === 'hi' ? 'क्या बदलें' : 'What to change'}</h3>
              <ol>
                {plan.changes.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ol>
            </>
          )}
          {plan.volunteerSpots.length > 0 && (
            <>
              <h3>{plan.language === 'hi' ? 'स्वयंसेवक कहाँ खड़े हों' : 'Where to put volunteers'}</h3>
              <ol className="spots">
                {plan.volunteerSpots.map((s, i) => (
                  <li key={i}>
                    <span className="spot-num" aria-hidden="true">
                      {i + 1}
                    </span>{' '}
                    {s.note}
                  </li>
                ))}
              </ol>
            </>
          )}
          {plan.announcements.length > 0 && (
            <>
              <h3>{plan.language === 'hi' ? 'घोषणाएँ' : 'Announcements'}</h3>
              <ul>
                {plan.announcements.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </>
          )}
          <p className="muted small">Written by: {modelLabel(state.offline ? 'local' : plan.model)}</p>
        </article>
      )}
    </div>
  )
}

/** Numbered pins on the map for the plan's volunteer spots. */
export function VolunteerPins({ spots, origin }: { spots: { p: Vec2; note: string }[]; origin: LatLng }) {
  const map = useMap()
  useEffect(() => {
    if (!map) return
    const markers = spots.map((s, i) => {
      const el = document.createElement('div')
      el.className = 'spot-pin'
      el.textContent = String(i + 1)
      el.title = s.note
      const at = toLatLng(s.p, origin)
      return new Marker({ element: el }).setLngLat([at.lng, at.lat]).addTo(map)
    })
    return () => markers.forEach((m) => m.remove())
  }, [map, spots, origin])
  return null
}
