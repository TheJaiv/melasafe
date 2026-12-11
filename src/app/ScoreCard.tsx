import type { Metrics, ScenarioMode } from '../shared/types'
import { BAND_LEGEND, scoreLines } from './scoreLines'

/** The run's numbers, each with one plain line, plus the colour legend. */
export function ScoreCard({ metrics, mode }: { metrics: Metrics; mode: ScenarioMode }) {
  return (
    <div className="score-card">
      <dl>
        {scoreLines(metrics, mode).map((l) => (
          <div className="score-line" key={l.label}>
            <dt>{l.label}</dt>
            <dd>
              <span className="score-value">
                {l.band && <span className="band" style={{ background: l.band.color }} aria-hidden="true" />} {l.value}
                {l.band && <span className="muted small"> {l.band.label}</span>}
              </span>
              <span className="muted small">{l.meaning}</span>
            </dd>
          </div>
        ))}
      </dl>
      <ul className="legend" aria-label="Crowding colours, people per square metre">
        {BAND_LEGEND.map((b) => (
          <li key={b.range}>
            <span className="band" style={{ background: b.band.color }} aria-hidden="true" /> {b.range}: {b.band.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
