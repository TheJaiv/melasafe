import { useState } from 'react'
import type { Layout, Scenario, ScenarioMode } from '../shared/types'
import { expectedPeople } from '../sim/safeLimit'
import { clockValue, DEFAULT_START, isMockMetrics, minutesFromStart, normalizeScenario, PRESETS } from './scenario'
import { ScoreCard } from './ScoreCard'
import { inputKey, type SimState } from './useSimulation'
import { missingToRun } from './newPlace'
import { Stopped } from './Stopped'

type NumField = { key: keyof Scenario; label: string; unit?: string }

const FIELDS: NumField[] = [
  { key: 'walkers', label: 'People on foot' },
  { key: 'cars', label: 'Cars' },
  { key: 'twoWheelers', label: 'Two-wheelers' },
  { key: 'peoplePerCar', label: 'People per car' },
  { key: 'durationMin', label: 'Run length', unit: 'min' },
]

const ARRIVALS = [
  { key: 'arrivalStartMin', label: 'First people arrive' },
  { key: 'arrivalEndMin', label: 'Last people arrive' },
] as const

/** A time box that keeps what is being typed until you leave it: a half-typed hour must not be read as a time. */
function ClockField({ label, value, onCommit }: { label: string; value: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft !== null) onCommit(draft)
    setDraft(null)
  }
  return (
    <label className="field">
      {label}
      <input
        type="time"
        value={draft ?? value}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
    </label>
  )
}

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
      <p className="people-total" aria-live="polite">
        <strong>{expectedPeople(scenario).toLocaleString('en-IN')}</strong> people expected
      </p>
      <div className="field-grid">
        <label className="field">
          Start time
          <input
            type="time"
            value={scenario.startClock ?? DEFAULT_START}
            onChange={(e) => onChange({ ...scenario, startClock: e.target.value || undefined })}
          />
        </label>
        {!leaving &&
          ARRIVALS.map((f) => (
            <ClockField
              key={f.key}
              label={f.label}
              value={clockValue(scenario.startClock, scenario[f.key])}
              onCommit={(v) => {
                const min = minutesFromStart(scenario.startClock, v)
                if (min !== null && min !== scenario[f.key]) onChange(normalizeScenario({ ...scenario, name: 'Custom', [f.key]: min }))
              }}
            />
          ))}
        {FIELDS.map((f) => (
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
  question = null,
  onAnswer,
  onRun,
  onCancel,
}: {
  layout: Layout
  scenario: Scenario
  sim: SimState
  /** What must be answered on Your place before a run means anything (B37): where people go in. */
  question?: string | null
  onAnswer?: () => void
  onRun: () => void
  onCancel: () => void
}) {
  const running = sim.status === 'running'
  const missing = missingToRun(layout, scenario)
  const stale = sim.status === 'done' && sim.inputKey !== inputKey(layout, scenario)
  return (
    <div className="run">
      <p className="small">
        <strong>{scenario.name}:</strong> {scenario.walkers.toLocaleString('en-IN')} people on foot, {scenario.cars.toLocaleString('en-IN')}{' '}
        cars, {scenario.twoWheelers.toLocaleString('en-IN')} two-wheelers, {layout.elements.filter((e) => !e.id.startsWith('mask-')).length} shapes on the map.
      </p>
      <div className="row">
        <button type="button" className="btn btn-main" disabled={running || missing.length > 0 || !!question} onClick={onRun}>
          {sim.status === 'done' ? 'Run again' : 'Run simulation'}
        </button>
        {running && (
          <button type="button" className="btn" onClick={onCancel}>
            Stop
          </button>
        )}
      </div>
      {question && missing.length === 0 && (
        <div className="plan-warn small" role="alert">
          <p>
            <strong>{question}</strong> Or say it is open ground. The crush forms at the entrance, so the run waits for this.
          </p>
          <button type="button" className="btn" onClick={onAnswer}>
            Mark the entrance
          </button>
        </div>
      )}
      {missing.length > 0 && (
        <p className="plan-warn small">
          Before you can run it: go to <strong>Your place</strong> and draw <strong>{missing.join(' and ')}</strong>.
        </p>
      )}
      {running && (
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(sim.progress * 100)}>
          <div className="progress-bar" style={{ width: `${Math.max(3, sim.progress * 100)}%` }} />
        </div>
      )}
      {sim.status === 'error' && <Stopped what="The simulation" message={sim.message} />}
      {sim.status === 'done' && <Summary sim={sim} stale={stale} mode={scenario.mode} />}
    </div>
  )
}

function Summary({ sim, stale, mode }: { sim: Extract<SimState, { status: 'done' }>; stale: boolean; mode: ScenarioMode }) {
  const m = sim.result.metrics
  return (
    <div className="editor-box">
      {isMockMetrics(m) && (
        <p className="mock-label">
          <strong>Mock data:</strong> these numbers come from the placeholder simulator, not from a real run.
        </p>
      )}
      {stale && <p className="muted small">The layout or scenario changed since this run. Run again to update.</p>}
      <ScoreCard metrics={m} mode={mode} />
      <p className="muted small">
        {sim.result.frames.length} frames · {sim.worker ? 'ran in the background' : 'ran on this page'}
      </p>
    </div>
  )
}
