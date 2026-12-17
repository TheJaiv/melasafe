import type { TrainedPick } from '../demos/trainedPicks'
import type { FixResult, Layout, Metrics, Scenario } from '../shared/types'
import { applyFix } from '../sim/fixit'
import { metricChanges, quickEstimate, verdict, worthListing } from './fixCompare'
import { reachOf } from './results/reach'
import { normalizeScenario } from './scenario'
import { TrainedPickRow } from './TrainedPickRow'
import { spreadIdea } from './simple/ideas'
import { TightLead } from './TightLead'
import { PICK_INDEX, SPREAD_INDEX, type FixIt } from './useFixIt'
import { inputKey, type SimState } from './useSimulation'
import { Stopped } from './Stopped'

function Progress({ value }: { value: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <div className="progress-bar" style={{ width: `${Math.max(3, value * 100)}%` }} />
    </div>
  )
}

/** Fix it step: search for safer layouts, check the chosen one with a full run, compare, and use it. */
export function FixPanel({
  layout,
  scenario,
  sim,
  fixit,
  onRunBaseline,
  onUse,
  pick = null,
  saved = null,
}: {
  layout: Layout
  scenario: Scenario
  sim: SimState
  fixit: FixIt
  onRunBaseline: () => void
  /** Our trained model's pick for this demo (B43), only while the demo is as the pick was made for it. */
  pick?: TrainedPick | null
  /** A demo's saved numbers (B46), what its saved fixes are compared with until the live run is done. */
  saved?: Metrics | null
  /** `changed` is the new scenario when the fix changes the event, not the layout (stagger arrivals, A19). */
  onUse: (layout: Layout, changed?: Scenario) => void
}) {
  const key = inputKey(layout, scenario)
  const baseline = sim.status === 'done' && sim.inputKey === key ? sim.result : null

  const { search, check } = fixit
  const fromSaved = search.status === 'done' && search.saved === true && search.key === key

  if (!baseline && !fromSaved)
    return (
      <div className="fix">
        <p className="small">Fix it compares changes against a run of your layout as it is now. Run it first.</p>
        <button type="button" className="btn btn-main" disabled={sim.status === 'running'} onClick={onRunBaseline}>
          Run simulation
        </button>
        {sim.status === 'running' && <Progress value={sim.progress} />}
        {sim.status === 'error' && <Stopped what="The simulation" message={sim.message} />}
      </div>
    )

  const searching = search.status === 'searching'
  const stale = search.status === 'done' && search.key !== key

  /** The full run of a fix once it is picked: progress, then the verdict. */
  const checkArea = (i: number, f: FixResult) => {
    if (check?.index !== i) return null
    return (
      <>
        {check.status === 'running' && (
          <>
            <p className="muted small">Running it in full…</p>
            <Progress value={check.progress} />
          </>
        )}
        {check.status === 'error' && <Stopped what="The check" message={check.message} />}
        {check.status === 'done' && baseline && (
          <Verdict
            before={baseline.metrics}
            after={check.result.metrics}
            extraClearMin={f.scenario ? f.scenario.arrivalEndMin - scenario.arrivalEndMin : 0}
            changesEvent={!!f.scenario}
            overflowCars={check.result.overflowCars}
            onUse={() => onUse(f.layout, f.scenario)}
            onClose={fixit.closeCheck}
          />
        )}
      </>
    )
  }

  // The pick is a layout change (C20 matched it to the simulator's own candidate), applied as Fix it applies one (B43).
  const picked: FixResult | null =
    pick?.valid && pick.fix && baseline ? { fix: pick.fix, layout: applyFix(layout, pick.fix), metrics: baseline.metrics, score: Number.NaN } : null

  const now = baseline?.metrics ?? (fromSaved ? saved : null)
  // A crowd that fits but packs (B48): the search has no change for that, so arriving evenly is offered before it.
  const spread = baseline && baseline.metrics.minutesAboveDanger < 1 ? spreadIdea(layout, scenario, baseline.metrics.peakDensity) : null
  const listed = search.status === 'done' ? search.fixes.flatMap((f, i) => (worthListing(now, search.baseScore, f) ? [{ f, i }] : [])) : []
  // No crush to take away and everyone got in: an empty list is then not a failure, and must not read like one.
  const nothingToCut = !!now && now.minutesAboveDanger === 0 && (!baseline || reachOf(baseline, scenario).level === 'all')

  return (
    <div className="fix">
      {baseline && <TightLead metrics={baseline.metrics} overflowCars={baseline.overflowCars ?? 0} />}
      {spread && (
        <div className={check?.index === SPREAD_INDEX ? 'fix-item fix-open' : 'fix-item'}>
          <p className="fix-desc">{spread.fix.description}</p>
          {check?.index !== SPREAD_INDEX && (
            <button type="button" className="btn" onClick={() => fixit.verify(SPREAD_INDEX, spread, normalizeScenario(scenario))}>
              Check and compare
            </button>
          )}
          {checkArea(SPREAD_INDEX, spread)}
        </div>
      )}
      <p>We try changes to gates, exits, barriers, parking and arrival times, and show the best three. Pick one to see it next to yours.</p>
      <TrainedPickRow
        pick={pick}
        canCheck={!!picked}
        open={check?.index === PICK_INDEX}
        onCheck={() => picked && fixit.verify(PICK_INDEX, picked, normalizeScenario(scenario))}
      >
        {picked && checkArea(PICK_INDEX, picked)}
      </TrainedPickRow>
      <div className="row">
        <button type="button" className="btn btn-main" disabled={searching || !baseline} onClick={() => fixit.find(layout, normalizeScenario(scenario))}>
          {search.status === 'done' ? 'Search again' : 'Find changes that help'}
        </button>
        {searching && (
          <button type="button" className="btn" onClick={fixit.cancel}>
            Stop
          </button>
        )}
      </div>
      {searching && (
        <>
          <Progress value={search.progress} />
          <p className="muted small">Trying each change. This takes up to a minute or two on a big venue.</p>
        </>
      )}
      {search.status === 'error' && <Stopped what="Fix it" message={search.message} />}
      {fromSaved && (
        <p className="muted small">
          These come from a saved search of this demo. Checking one runs it live{baseline ? '' : ', once the run of the demo itself is done'}.
        </p>
      )}
      {stale && <p className="muted small">The layout or scenario changed since this search. Search again to update.</p>}
      {search.status === 'done' && listed.length === 0 && (
        <p className="small">
          {nothingToCut ? 'The crowd fits, so there is no crush risk to reduce.' : 'None of the changes the simulator can try cuts the risk by 10% or more.'}
        </p>
      )}
      {listed.length > 0 && (
        <ol className="fix-list">
          {listed.map(({ f, i }) => {
            const open = check?.index === i
            return (
              <li key={i} className={open ? 'fix-item fix-open' : 'fix-item'}>
                <p className="fix-desc">{f.fix.description}</p>
                <p className="muted small">{quickEstimate(now, f.metrics)}</p>
                {!open && (
                  <button type="button" className="btn" disabled={stale || !baseline} onClick={() => fixit.verify(i, f, normalizeScenario(scenario))}>
                    Check and compare
                  </button>
                )}
                {checkArea(i, f)}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

function Verdict({
  before,
  after,
  extraClearMin,
  overflowCars,
  changesEvent,
  onUse,
  onClose,
}: {
  before: Parameters<typeof verdict>[0]
  after: Parameters<typeof verdict>[1]
  extraClearMin: number
  overflowCars: number | undefined
  changesEvent: boolean
  onUse: () => void
  onClose: () => void
}) {
  const v = verdict(before, after, undefined, extraClearMin, overflowCars)
  return (
    <div className="fix-check">
      <p className={`verdict verdict-${v.kind === 'better' ? 'small' : v.kind}`}>{v.text}</p>
      <ul className="changes">
        {metricChanges(before, after).map((c) => (
          <li key={c.label}>
            <span className="muted">{c.label}:</span> {c.text}{' '}
            <span className={`change change-${c.direction}`}>{c.direction === 'same' ? '(same)' : `(${c.direction})`}</span>
          </li>
        ))}
      </ul>
      <p className="muted small">The map shows your layout and this one side by side, playing together.</p>
      <div className="row">
        {v.kind !== 'worse' && (
          <button type="button" className="btn btn-main" onClick={onUse}>
            {changesEvent ? 'Use this plan' : 'Use this layout'}
          </button>
        )}
        <button type="button" className="btn" onClick={onClose}>
          Close compare
        </button>
      </div>
    </div>
  )
}
