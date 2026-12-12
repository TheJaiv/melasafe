import type { Layout, LayoutElement, Scenario } from '../shared/types'

/** Used when a scenario does not set its own share (same default as src/sim/traffic.ts). */
const DEFAULT_DROPOFF_PCT = 60

/** "Your event" step, Assumptions (B18): the two numbers the results swing on (A21), each with one line on what it means. */
export function Assumptions({
  layout,
  scenario,
  onScenario,
  onElement,
}: {
  layout: Layout
  scenario: Scenario
  onScenario: (s: Scenario) => void
  onElement: (id: string, patch: Partial<LayoutElement>) => void
}) {
  const targets = layout.elements.filter((e) => e.kind === 'target')
  const pct = scenario.dropoffShare === undefined ? '' : String(Math.round(scenario.dropoffShare * 100))
  return (
    <details className="assumptions plan-group">
      <summary>Assumptions (guesses you can change)</summary>
      <p className="muted small">Guesses, not counts. Change them if you know better.</p>
      <label className="field">
        Cars that drop people off and leave (%)
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          placeholder={String(DEFAULT_DROPOFF_PCT)}
          value={pct}
          onChange={(e) => {
            const v = e.target.value
            if (v === '') return onScenario({ ...scenario, dropoffShare: undefined })
            const n = Number(v)
            if (Number.isFinite(n)) onScenario({ ...scenario, dropoffShare: Math.min(100, Math.max(0, n)) / 100 })
          }}
        />
      </label>
      <p className="muted small">
        The rest park. Blank means {DEFAULT_DROPOFF_PCT}%. Lower it if most guests drive in and stay, as at a society function.
      </p>
      {targets.map((t) => (
        <label className="field" key={t.id}>
          {t.label || 'Where people go'}: people let in per minute
          <input
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="no queue"
            value={t.throughputPerMin === undefined ? '' : String(t.throughputPerMin)}
            onChange={(e) => {
              const v = e.target.value
              const n = Number(v)
              onElement(t.id, { throughputPerMin: v === '' || !(n > 0) ? undefined : n })
            }}
          />
        </label>
      ))}
      {targets.length > 0 && (
        <p className="muted small">
          For darshan, a ticket check or a narrow door: people queue to get in. Blank means everyone walks straight in.
        </p>
      )}
    </details>
  )
}
