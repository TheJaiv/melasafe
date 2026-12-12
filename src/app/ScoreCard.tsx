import type { Metrics, RunRange, ScenarioMode } from '../shared/types'
import { HowWeKnow } from './HowWeKnow'
import { crushArithmetic } from './numbersText'
import { BAND_LEGEND, CAR_GAP_M, scoreLines } from './scoreLines'

/** The run's numbers, each with one plain line, plus the colour legend. */
export function ScoreCard({ metrics, mode, startClock, range }: { metrics: Metrics; mode: ScenarioMode; startClock?: string; range?: RunRange }) {
  return (
    <div className="score-card">
      <dl>
        {scoreLines(metrics, mode, startClock).map((l) => (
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
      <HowWeKnow
        lines={[
          crushArithmetic(metrics),
          'People are moved on a 1 m grid every half second; they slow down as a square metre fills and stop at 8 people per m², the most the model holds.',
          `Car queue: stopped cars in one line, about ${CAR_GAP_M} m of road per car. Car delay: average extra minutes per vehicle against driving the same roads empty at 25 km/h, waiting to get on the road included.`,
          `Time to clear: minutes until the last person ${mode === 'exit-all' ? 'has left' : 'has reached where they were going'}.`,
        ]}
        range={range}
      />
    </div>
  )
}
