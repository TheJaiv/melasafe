import type { FixResult, Layout, Metrics, Scenario } from '../../shared/types'
import { metricChanges, verdict } from '../fixCompare'
import { tightCauses } from '../tight'
import { TightLead } from '../TightLead'
import { normalizeScenario } from '../scenario'
import { Stopped } from '../Stopped'
import type { FixIt } from '../useFixIt'

const bar = (label: string, value: number) => (
  <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
    <div className="progress-bar" style={{ width: `${Math.max(3, value * 100)}%` }} />
  </div>
)

/** B35: the Expert view's Fix it on the answer itself, plus the quick check's own ideas (ideas.ts). Both only propose; a
 * full run alone can call a change safer. `layout` is the one the answer ran on (map buildings included), `before` that
 * run's numbers. */
export function MakeSafer({
  layout,
  scenario,
  before,
  overflowCars,
  options,
  found,
  busy,
  fixit,
  onUse,
}: {
  layout: Layout
  scenario: Scenario
  before: Metrics
  /** Cars with no parking in that run. */
  overflowCars: number
  /** The quick check's own ideas first, then what the search found. */
  options: FixResult[]
  /** How many of them the search found. */
  found: number
  busy: boolean
  fixit: FixIt
  onUse: (f: FixResult) => void
}) {
  const { search, check } = fixit

  if (tightCauses(before, overflowCars).length === 0)
    return <p className="rs-lead">No crush risk and nowhere too crowded in this run, so there is nothing to fix.</p>

  const onFoot = scenario.cars + scenario.twoWheelers === 0
  return (
    <div className="fix">
      <TightLead metrics={before} overflowCars={overflowCars} />
      <p>Check a change and the map plays it next to how it is now.</p>
      {options.length > 0 && (
        <ol className="fix-list">
          {options.map((f, i) => {
            const open = check?.index === i ? check : null
            const extra = f.scenario ? f.scenario.arrivalEndMin - scenario.arrivalEndMin : 0
            const v = open?.status === 'done' ? verdict(before, open.result.metrics, undefined, extra, open.result.overflowCars) : null
            return (
              <li key={f.fix.description} className={open ? 'fix-item fix-open' : 'fix-item'}>
                <p className="fix-desc">{f.fix.description}</p>
                {!open && (
                  <button type="button" className="btn" onClick={() => fixit.verify(i, f, normalizeScenario(scenario))}>
                    Check this
                  </button>
                )}
                {open?.status === 'running' && (
                  <>
                    <p className="muted small">Running it in full…</p>
                    {bar('Checking this fix', open.progress)}
                  </>
                )}
                {open?.status === 'error' && <Stopped what="The check" message={open.message} />}
                {open?.status === 'done' && v && (
                  <div className="fix-check">
                    <p className={`verdict verdict-${v.kind === 'better' ? 'small' : v.kind}`}>{v.text}</p>
                    <ul className="changes">
                      {metricChanges(before, open.result.metrics)
                        .filter((c) => !(onFoot && /car/i.test(c.label)))
                        .map((c) => (
                          <li key={c.label}>
                            <span className="muted">{c.label}:</span> {c.text}
                          </li>
                        ))}
                    </ul>
                    {v.kind !== 'worse' && (
                      <button type="button" className="btn btn-main" onClick={() => onUse(f)}>
                        Use this in my plan
                      </button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {busy && <p className="muted small">More options open once the check of how many it holds is done.</p>}
      {search.status === 'idle' && (
        <button type="button" className="btn btn-main" disabled={busy} onClick={() => fixit.find(layout, normalizeScenario(scenario))}>
          Search for more fixes
        </button>
      )}
      {search.status === 'searching' && (
        <>
          <p className="small" aria-live="polite">
            Trying each change. This takes up to a minute or two.
          </p>
          {bar('Searching for fixes', search.progress)}
          <button type="button" className="btn" onClick={fixit.cancel}>
            Stop
          </button>
        </>
      )}
      {search.status === 'error' && (
        <>
          <Stopped what="The search" message={search.message} />
          <button type="button" className="btn" onClick={() => fixit.find(layout, normalizeScenario(scenario))}>
            Try again
          </button>
        </>
      )}
      {search.status === 'done' && found === 0 && (
        <p className="small">The search found no other change that cuts the risk by 10% or more. With the real walls, gates and exits drawn in the Full planner, it can try more.</p>
      )}
    </div>
  )
}
