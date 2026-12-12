import { useEffect, useMemo, useState } from 'react'
import type { FixResult, Layout, Scenario, Vec2 } from '../../shared/types'
import { DrawingWarnings } from '../DrawingWarnings'
import { loadLayout } from '../editor/editorModel'
import { crushWindow, nearestLabel, nextActions, verdictCard } from '../eventPlanView'
import { planLink, planPayload } from '../planLink'
import { MapGrab, PrintPack } from '../PrintPack'
import { type Paths, runLayout } from '../entrances'
import { isMapBuilding } from '../tileBuildings'
import { whatsappUrl } from '../printText'
import { clockAt } from '../scenario'
import { useEventPlan } from '../useEventPlan'
import { inputKey, useSimulation } from '../useSimulation'
import { CrowdMap } from './CrowdMap'
import { CrowdKey, CrowdPlayer } from './CrowdPlayer'
import { MakeSafer } from './MakeSafer'
import { PlaceMap } from './PlaceMap'
import { answerMessage, expertWouldReplace, headline, isRough, limitAssumes, NOTHING_FOUND, notCounted, onOpenGround, printNote, theirFigure } from './simple'

/** Screen 4: is it safe, how many can it hold, what do I do. `layout` and `scenario` are frozen for the run.
 * `buildings`: the map's buildings around a place of the person's own; null for the example, or if they did not load.
 * `changes`: fixes already taken from "Make it safer"; the answer is for the event with them made. */
export function Answer({
  layout,
  scenario,
  example,
  buildings,
  paths,
  changes,
  onUse,
  onUndo,
}: {
  layout: Layout
  scenario: Scenario
  example: boolean
  buildings: Vec2[][] | 'loading' | null
  /** The map's roads, paths and lawns there (A38). */
  paths?: Paths
  changes: string[]
  onUse: (f: FixResult) => void
  onUndo: () => void
}) {
  const sim = useSimulation()
  const [note, setNote] = useState('')
  const [controls, setControls] = useState<HTMLElement | null>(null)
  const waiting = buildings === 'loading'
  // As the Expert view does (B30): the run sees the map's buildings; the drawing that is kept and shared does not.
  // The place people go has its walls and entrances there too (B37); the example keeps its drawn layout.
  const walked = useMemo(() => (example ? layout : runLayout(layout, Array.isArray(buildings) ? buildings : null, paths)), [layout, buildings, paths, example])
  const blocked = walked.elements.some(isMapBuilding)
  useEffect(() => {
    if (!waiting) void sim.run(walked, scenario)
  }, [walked, scenario, waiting])

  const result = !waiting && sim.state.status === 'done' && sim.state.inputKey === inputKey(walked, scenario) ? sim.state.result : null
  const event = useEventPlan(walked, scenario, result)
  const plan = result ? event.plan : null

  const skipped = notCounted(layout, scenario, blocked)
  const onPaper = printNote(skipped, changes)
  // The printed plan carries the same warning (see simple.css).
  useEffect(() => {
    if (!onPaper) return
    document.body.dataset.checkNote = onPaper // PrintPack reads it, to leave room for it on the page
    document.body.style.setProperty('--check-note', JSON.stringify(onPaper))
    return () => {
      delete document.body.dataset.checkNote
      document.body.style.removeProperty('--check-note')
    }
  }, [onPaper])

  async function openExpert() {
    let saved: Layout | null = null
    try {
      saved = loadLayout(localStorage)
    } catch {
      // storage blocked: nothing saved to lose
    }
    if (expertWouldReplace(saved, layout)) {
      const ok = window.confirm(
        `The Full planner already has your drawing of ${saved!.name}. Opening this one replaces it, with its event numbers. Continue?`,
      )
      if (!ok) return setNote('Kept your saved drawing. The Full planner was not opened.')
    }
    if (example && !changes.length) return location.assign('/plan?demo=pushkar')
    location.assign(await planLink(location.origin, planPayload(layout, scenario, example ? { demo: 'pushkar' } : 'tiles')))
  }

  const rough = isRough(layout)
  const made = plan && result ? verdictCard(plan, scenario, nearestLabel(layout, result.metrics.peakDensityAt), event.checking) : null
  const card = made && rough ? { ...made, limit: onOpenGround(made.limit, blocked, layout.elements.some((e) => e.kind === 'gate')) } : made
  const head = plan ? headline(plan.verdict, rough) : ''
  const found = plan ? nextActions(plan, scenario) : []
  const actions = [...changes, ...(found.length ? found : [NOTHING_FOUND])]
  const tone = plan?.verdict === 'unsafe' ? 'worse' : plan?.verdict === 'tight' || rough ? 'small' : 'safer'

  return (
    <div className="answer-col">
      <div className="simple-body answer-top">
        {example && (
          <p className="simple-hint">
            Example: {layout.name}, {scenario.name}. The full demo, with its walls, gate, parking and cars; the crowd is an estimate.
          </p>
        )}
        {sim.state.status === 'error' && (
          <>
            <p role="alert">The check did not finish: {sim.state.message}</p>
            <button type="button" className="btn btn-main simple-big" onClick={() => void sim.run(walked, scenario)}>
              Try again
            </button>
          </>
        )}
        {(waiting || sim.state.status === 'running' || sim.state.status === 'idle') && (
          <>
            <p aria-live="polite">{waiting ? 'Reading the buildings from the map…' : 'Walking your crowd through the place…'}</p>
            <span className="progress" role="progressbar" aria-label="Checking">
              <span className="progress-bar" style={{ width: `${Math.round((sim.state.status === 'running' ? sim.state.progress : 0) * 100)}%` }} />
            </span>
          </>
        )}
        {card && plan && result && (
          <>
            <div className={`verdict-card verdict-${tone} simple-card`}>
              <p className="simple-verdict">{head}</p>
              <p>
                {card.crowd.charAt(0).toUpperCase() + card.crowd.slice(1)}, starting {clockAt(scenario.startClock, 0)}.
              </p>
              {card.limit === 'checking' ? (
                <p aria-live="polite">
                  <strong>How many it holds:</strong> working it out…
                  <span className="progress progress-busy" role="progressbar" aria-label="Working out how many it holds">
                    <span className="progress-bar" />
                  </span>
                </p>
              ) : (
                card.limit && (
                  <p aria-live="polite">
                    <strong>Holds safely:</strong> {card.limit}
                  </p>
                )
              )}
              {!example && card.limit && <p className="muted small">{limitAssumes(layout)}</p>}
              {card.risk && (
                <p>
                  <strong>{card.risk.label}:</strong> {card.risk.text}
                </p>
              )}
              {card.parking && <p>{card.parking}</p>}
              {card.cause && <p className="muted small">{theirFigure(card.cause, example)}</p>}
              {changes.length > 0 && (
                <p>
                  <strong>Only if you do this:</strong> {changes.join('; ')}.{' '}
                  <button type="button" className="link-button" onClick={onUndo}>
                    Undo
                  </button>
                </p>
              )}
            </div>
            {result.warnings?.map((w) => (
              <p key={w} role="alert">
                {w}
              </p>
            ))}
            <DrawingWarnings layout={layout} />
          </>
        )}
      </div>

      {/* On a phone the map sits here, right under the verdict (B40): simple.css orders it. */}
      <div className="simple-body answer-rest">
        {card && plan && result && (
          <>
            <h2>What to do</h2>
            <ol className="simple-actions">
              {actions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ol>

            {!event.checking && (
              <a
                className="btn btn-main simple-big"
                href={whatsappUrl(answerMessage(layout.name, head, card, actions, skipped, changes))}
                target="_blank"
                rel="noopener noreferrer"
              >
                Share this answer on WhatsApp
              </a>
            )}

            {skipped.length > 0 && (
              <>
                <h2>Not counted in this check</h2>
                <ul className="simple-actions">
                  {skipped.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </>
            )}

            <h2>Make it safer</h2>
            <MakeSafer
              layout={walked}
              scenario={scenario}
              before={result.metrics}
              limit={event.checking ? null : (plan.safeLimitRange?.low ?? plan.safeLimit)}
              busy={event.checking}
              example={example}
              onUse={onUse}
            />

            {/* Folded, so the answer is not four phone screens long. */}
            <details className="simple-fold">
              <summary>Where the crowd packs</summary>
              <CrowdMap layout={walked} result={result} noBuildings={!example && buildings === null} />
            </details>

            {event.checking ? (
              <p className="muted small">Sharing and printing open once the check of how many it holds is done.</p>
            ) : (
              <details className="simple-fold">
                <summary>Print the plan, banners and permission letter</summary>
                {/* The guest message speaks of parking and gates, which a quick drawing never asked about: example only. */}
                <div className={example ? undefined : 'simple-own'}>
                  <PrintPack
                    plan={plan}
                    mock={event.mock}
                    checking={event.checking}
                    layout={layout}
                    scenario={scenario}
                    peakAt={result.metrics.peakDensityAt}
                    realMap
                    safety={null}
                    metrics={result.metrics}
                    roadsFrom={example ? { demo: 'pushkar' } : 'tiles'}
                    quick={example ? undefined : head}
                  />
                </div>
              </details>
            )}
            <p className="small">
              <strong>Flags risky spots. Does not certify an event as safe.</strong>
            </p>
          </>
        )}
        <h2>Go further</h2>
        <p className="small muted">Watch the crowd move, try fixes, add walls, gates, parking and cars. This drawing goes with you.</p>
        <button type="button" className="btn simple-big" onClick={() => void openExpert()}>
          Open in Full planner
        </button>
        {note && (
          <p className="muted small" role="status">
            {note}
          </p>
        )}
        <nav className="simple-links" aria-label="More on MelaSafe">
          <a href="/check">Check another place</a>
          <a href="/demos">All example events</a>
          <a href="/validation">How accurate is it?</a>
        </nav>
      </div>
      <div className="answer-map">
        <PlaceMap layout={layout}>
          <MapGrab />
          {plan && result && (
            <CrowdPlayer
              plan={plan}
              layout={layout}
              scenario={scenario}
              result={result}
              risk={
                crushWindow(plan.timeline)
                  ? { p: result.metrics.peakDensityAt, label: crushWindow(plan.timeline)?.crush ? 'Crush risk' : 'Crowded' }
                  : undefined
              }
              controls={controls}
            />
          )}
        </PlaceMap>
        <div ref={setControls} />
        {plan && result && result.frames.length > 0 && <CrowdKey />}
      </div>
    </div>
  )
}
