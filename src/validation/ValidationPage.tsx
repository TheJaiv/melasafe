import { useEffect, useState } from 'react'
import '../app/home.css'
import { elphinstoneResults as bt } from '../shared/backtest'
import { scale, validationCharts, type Chart, type ValidationData } from './chart'
import './validation.css'

const W = 560
const H = 300
const PAD = { l: 52, r: 16, t: 16, b: 44 }

/** /validation (B19): the model against published measurements, from public/validation.json (A24). */
export function ValidationPage() {
  const [data, setData] = useState<ValidationData | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    fetch('/validation.json')
      .then((r) => (r.ok ? (r.json() as Promise<ValidationData>) : Promise.reject(new Error(String(r.status)))))
      .then(setData)
      .catch(() => setFailed(true))
  }, [])

  return (
    <main className="home validation">
      <p className="home-name">
        <a href="/" className="home-link">
          MelaSafe
        </a>
      </p>
      <h1>How the model compares with published measurements</h1>
      <p className="home-for">
        Two tests anyone can repeat: how fast people walk as a crowd gets denser, and how many get through a gate. Where we differ from
        the published numbers, we say which way it pushes our results.
      </p>
      {failed && <p>The validation data could not be loaded.</p>}
      {!data && !failed && <p className="muted">Loading…</p>}
      {data && <Tests data={data} />}

      <section className="home-section">
        <h2>Back-test on a past crush</h2>
        <p>
          The foot-overbridge between Elphinstone Road and Parel stations, Mumbai, on the morning of 29 September 2017: an approximate
          reconstruction from public reports. The bridge deck was 5 m by 32 m, with two exit stairs 2.1 m wide; four trains arrived at about the
          same time, in heavy rain. We assume {bt.crowd.toLocaleString('en-IN')} people left by this bridge at once.
        </p>
        <ul>
          <li>
            <strong>As it happened:</strong> crush risk on {bt.asItHappened.worst}, where the reports place the crush, in {bt.asItHappened.crushRuns} of{' '}
            {bt.asItHappened.runs} runs, for {bt.asItHappened.minutesAtCrushRisk.join(' to ')} minutes, starting within a minute.
          </li>
          <li>
            <strong>Permission check:</strong> the model says the bridge holds about {bt.asItHappened.safeLimit} people leaving at once without crush risk.
          </li>
          <li>
            <strong>With precautions</strong> ({bt.withPrecautions.precaution}): {bt.withPrecautions.minutesAtCrushRisk.join(' to ')} minutes, still in{' '}
            {bt.withPrecautions.crushRuns} of {bt.withPrecautions.runs} runs; the worst spot moves to {bt.withPrecautions.worst}, and the bridge holds about{' '}
            {bt.withPrecautions.safeLimit}. The model suggests the risk might have been lower, not gone.
          </li>
          <li>
            <strong>Holding people on the platforms</strong> and letting them up {bt.held.batch} at a time every {bt.held.everyMin} minutes, stairs as built:{' '}
            {bt.held.minutesAtCrushRisk.join(' to ')} minutes of crush risk in {bt.held.crushRuns} of {bt.held.runs} runs, and {Math.round(bt.held.allOffMin[0])} to{' '}
            {Math.round(bt.held.allOffMin[1])} minutes to clear everyone.
          </li>
          <li>
            <strong>Both precautions</strong> (wider stairs, and {bt.heldWider.batch} at a time every {bt.heldWider.everyMin} minutes): a minute or more of crush risk in{' '}
            {bt.heldWider.crushRuns} of {bt.heldWider.runs} runs, with brief moments only ({bt.heldWider.minutesAtCrushRisk.join(' to ')} minutes in all, peak {bt.heldWider.peakPerM2}{' '}
            people/m²), and everyone off the platforms in {Math.round(bt.heldWider.allOffMin[0])} to {Math.round(bt.heldWider.allOffMin[1])} minutes. The model suggests the risk
            might have been lower.
          </li>
        </ul>
        <p className="muted small">
          Limits: the crowd size and the platforms are assumptions, and the reports give no timing beyond four trains at about the same time, so only the place is a test. The model also flags a much
          smaller crowd (400 people), partly because its gates pass fewer people than the measurements above, so it shows where the bridge
          breaks, not where an ordinary morning ends. Sources for every input are in docs/backtest.md. <a href="/plan?demo=backtest-elphinstone">Run it</a> ·{' '}
          <a href="/plan?demo=backtest-elphinstone-wider">Run it with wider stairs</a> ·{' '}
          <a href="/plan?demo=backtest-elphinstone-held">Run it with both precautions</a>
        </p>
      </section>

      <footer className="home-foot">
        <p className="disclaimer">Flags risky spots. Does not certify an event as safe.</p>
        <a href="/plan">Open the tool</a> · <a href="/demos">Demos</a> · <a href="/status">Build status</a>
      </footer>
    </main>
  )
}

function Tests({ data }: { data: ValidationData }) {
  const [speed, gates] = validationCharts(data)
  const m = data.model
  const when = new Date(data.generatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <>
      <p className="muted small">
        Measured on {when}. Model settings: a {m.cellSizeM} m grid, a step every {m.stepSec} s, free walking speed {m.freeSpeedMs} m/s,
        people stop at {m.speedZeroAtPerM2} per m², gates pass {m.gateFlowPerMetrePerMin} people per metre a minute at most.
      </p>

      <section className="home-section">
        <h2>{speed.title}</h2>
        <p>{data.speedDensity.setup}</p>
        <ChartSvg chart={speed} />
        <p>{data.summary[0]}</p>
        <p className="muted small">
          Reference: {data.speedDensity.reference.citation} Formula: {data.speedDensity.reference.formula}.{' '}
          <a href={data.speedDensity.reference.url}>Source</a>
        </p>
      </section>

      <section className="home-section">
        <h2>{gates.title}</h2>
        <p>{data.bottleneck.setup}</p>
        <ChartSvg chart={gates} />
        {data.summary.slice(1).map((s) => (
          <p key={s}>{s}</p>
        ))}
        <ul className="muted small validation-refs">
          {data.bottleneck.references.map((r) => (
            <li key={r.name}>
              {r.citation} {r.where} <a href={r.url}>Source</a>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

function ChartSvg({ chart }: { chart: Chart }) {
  const x = scale([chart.x.min, chart.x.max], [PAD.l, W - PAD.r])
  const y = scale([chart.y.min, chart.y.max], [H - PAD.b, PAD.t])
  const path = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ')
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${chart.title}: ${chart.series.map((s) => s.name).join(', ')}`}>
        {chart.y.ticks.map((t) => (
          <g key={`y${t}`}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="chart-tick">
              {t}
            </text>
          </g>
        ))}
        {chart.x.ticks.map((t) => (
          <text key={`x${t}`} x={x(t)} y={H - PAD.b + 16} textAnchor="middle" className="chart-tick">
            {t}
          </text>
        ))}
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} className="chart-axis" />
        <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={H - PAD.b} className="chart-axis" />
        <text x={(PAD.l + W - PAD.r) / 2} y={H - 6} textAnchor="middle" className="chart-label">
          {chart.x.label}
        </text>
        <text x={12} y={(PAD.t + H - PAD.b) / 2} textAnchor="middle" className="chart-label" transform={`rotate(-90 12 ${(PAD.t + H - PAD.b) / 2})`}>
          {chart.y.label}
        </text>
        {chart.line && <line x1={PAD.l} x2={W - PAD.r} y1={y(chart.line.y)} y2={y(chart.line.y)} className="chart-guide" />}
        {chart.series.map((s) => (
          <g key={s.name} className={`series series-${s.style}`}>
            {s.joined && <path d={path(s.points)} />}
            {s.points.map((p, i) =>
              s.style === 'ref-square' ? (
                <rect key={i} x={x(p.x) - 4} y={y(p.y) - 4} width={8} height={8} />
              ) : (
                <circle key={i} cx={x(p.x)} cy={y(p.y)} r={4} />
              ),
            )}
          </g>
        ))}
      </svg>
      <figcaption className="chart-key small">
        {chart.series.map((s) => (
          <span key={s.name} className={`key key-${s.style}`}>
            {s.name}
          </span>
        ))}
        {chart.line && <span className="key key-guide">{chart.line.name}</span>}
      </figcaption>
    </figure>
  )
}
