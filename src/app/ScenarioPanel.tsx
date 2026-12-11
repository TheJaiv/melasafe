import type { Layout, Scenario } from '../shared/types'
import { densityBand, isMockMetrics, normalizeScenario, PRESETS } from './scenario'
import { inputKey, type SimState } from './useSimulation'

type NumField = { key: keyof Scenario; label: string; unit?: string }

const FIELDS: NumField[] = [
  { key: 'walkers', label: 'People on foot' },
  { key: 'cars', label: 'Cars' },
  { key: 'twoWheelers', label: 'Two-wheelers' },
  { key: 'peoplePerCar', label: 'People per car' },
  { key: 'arrivalStartMin', label: 'Arrivals start', unit: 'min' },
  { key: 'arrivalEndMin', label: 'Arrivals end', unit: 'min' },
  { key: 'durationMin', label: 'Run length', unit: 'min' },
]

/** Scenario step: presets plus the numbers behind them. */
export function ScenarioPanel({ scenario, onChange }: { scenario: Scenario; onChange: (s: Scenario) => void }) {
  const set = (key: keyof Scenario, value: number) => onChange({ ...scenario, name: 'Custom', [key]: value })
  const leaving = scenario.mode === 'exit-all'
  return (
    <div className="scenario">
      <div className="row" role="group" aria-label="Presets">
        {PRESETS.map((p) => (
          <button
            type="button"
            key={p.label}
            className={scenario.name === p.scenario.name ? 'tool tool-on' : 'tool'}
            aria-pressed={scenario.name === p.scenario.name}
            onClick={() => onChange(p.scenario)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="muted small">{PRESETS.find((p) => p.scenario.name === scenario.name)?.hint ?? 'Your own numbers.'}</p>
      <div className="field-grid">
        {FIELDS.filter((f) => !(leaving && (f.key === 'arrivalStartMin' || f.key === 'arrivalEndMin'))).map((f) => (
          <label className="field" key={f.key}>
            {f.label}
            {f.unit ? ` (${f.unit})` : ''}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={String(scenario[f.key])}
              onChange={(e) => set(f.key, e.target.value === '' ? 0 : Number(e.target.value))}
              onBlur={() => onChange(normalizeScenario(scenario))}
            />
          </label>
        ))}
      </div>
      {leaving && <p className="muted small">Everyone is inside at the start and leaves by the exit gates.</p>}
    </div>
  )
}

/** Run step: run button, progress bar and the headline numbers. */
export function RunPanel({
  layout,
  scenario,
  sim,
  onRun,
  onCancel,
}: {
  layout: Layout
  scenario: Scenario
  sim: SimState
  onRun: () => void
  onCancel: () => void
}) {
  const running = sim.status === 'running'
  const stale = sim.status === 'done' && sim.inputKey !== inputKey(layout, scenario)
  return (
    <div className="run">
      <p className="small">
        <strong>{scenario.name}:</strong> {scenario.walkers.toLocaleString('en-IN')} people on foot, {scenario.cars.toLocaleString('en-IN')} cars,{' '}
        {scenario.twoWheelers.toLocaleString('en-IN')} two-wheelers, {layout.elements.length} shapes on the map.
      </p>
      <div className="row">
        <button type="button" className="btn btn-main" disabled={running} onClick={onRun}>
          {sim.status === 'done' ? 'Run again' : 'Run simulation'}
        </button>
        {running && (
          <button type="button" className="btn" onClick={onCancel}>
            Stop
          </button>
        )}
      </div>
      {running && (
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(sim.progress * 100)}>
          <div className="progress-bar" style={{ width: `${Math.max(3, sim.progress * 100)}%` }} />
        </div>
      )}
      {sim.status === 'error' && <p>The simulation stopped: {sim.message}</p>}
      {sim.status === 'done' && <Summary sim={sim} stale={stale} />}
    </div>
  )
}

function Summary({ sim, stale }: { sim: Extract<SimState, { status: 'done' }>; stale: boolean }) {
  const m = sim.result.metrics
  const mock = isMockMetrics(m)
  const band = densityBand(m.peakDensity)
  return (
    <div className="editor-box">
      {mock && (
        <p className="mock-label">
          <strong>Mock data:</strong> the real simulator is not connected yet, so these numbers are placeholders.
        </p>
      )}
      {stale && <p className="muted small">The layout or scenario changed since this run. Run again to update.</p>}
      <p>
        Peak crowding: <strong>{m.peakDensity.toFixed(1)} people/m²</strong>{' '}
        <span className="band" style={{ background: band.color }} /> {band.label}
      </p>
      <p className="small">
        {m.minutesAboveDanger} min with a crush-risk spot · everyone through in {m.timeToClearMin} min · longest car queue {m.maxJamLengthM} m
      </p>
      <p className="muted small">
        {sim.result.frames.length} frames · {sim.worker ? 'ran in the background' : 'ran on this page'}
      </p>
    </div>
  )
}
