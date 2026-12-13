import { useEffect, useState } from 'react'
import '../app/home.css'
import { ReplayVideo } from '../app/home/ReplayVideo'
import { elphinstoneResults as bt } from '../shared/backtest'
import { chinnaswamyBacktest as cb } from '../shared/backtestChinnaswamy'
import { scale, validationCharts, type Chart, type ValidationData } from './chart'
import './validation.css'

/** Chinnaswamy at the reported crowd. */
const big = (people: number, setup: 'threeOpen' | 'slowChecks' = 'threeOpen') => cb.reportedCrowd.find((r) => r.people === people && r.setup === setup)!
const lakh = (people: number) => String(people / 100_000)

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

      <section className="home-section">
        <h2>Back-test 2: M. Chinnaswamy Stadium, Bengaluru, 4 June 2025</h2>
        <p>
          The crush outside the stadium during the RCB victory event, where 11 people died: an approximate reconstruction on the
          OpenStreetMap streets as they were on 1 June 2025, with the {cb.mappedGates} gates we could place from a gate map (Gates 1 to 9 on
          Queen&apos;s Road, 17 to 21 on Link Road). We assume {cb.crowd.toLocaleString('en-IN')} people reach the gates between 14:00 and 17:00,
          most around 15:30: 45% from Cubbon Park metro, 40% from MG Road metro, and 5% each from the Vidhana Soudha side, Queen&apos;s Circle and
          Cubbon Road. The stadium takes 35,000, and people move to a less crowded gate when that beats the queue. The gate widths (3 m), the
          split and the capacity are assumptions, and we did not tune them to match where people died.
        </p>
        <figure className="backtest-map">
          <img
            src="/backtests/chinnaswamy-slow-checks.svg"
            alt="Map of the stadium grounds with Queen's Road on the west and Link Road on the east. Black areas, where the model reaches crush density, run past Gates 1 to 9 on Queen's Road and sit at Gate 21, with small ones at Gates 17, 19 and 20; grey rings mark the gates where people died."
          />
        </figure>
        <ul>
          <li>
            <strong>Where it happened:</strong> 7 of the 11 deaths were on Queen&apos;s Road (1 at Gate 1, 2 at Gate 6, 4 at Gate 7) and 4 at Gates 17
            to 21 on Link Road, per the state government&apos;s memo to the High Court. Reports also name crushes at Gates{' '}
            {cb.reported.crushNamedAtGates.join(', ')}.
          </li>
          <li>
            <strong>Ticket checks slowing every gate</strong> ({cb.setups.slowChecks.label}): crush density at{' '}
            {cb.setups.slowChecks.gates.length} of the {cb.mappedGates} gates, all but Gate 18, for{' '}
            {cb.setups.slowChecks.minutesAtCrushAnywhere.join(' to ')} minutes in all. That includes Gates 1, 2, 6, 7, 17 and 21, which reports
            name, but <strong>a model that flags nearly every gate cannot say which gate is the dangerous one</strong>. Picking as many gates at
            random would do as well.
          </li>
          <li>
            <strong>Road by road</strong> (is a 10 m stretch at 5 people/m² or more across its whole width?): Link Road, where 4 died, is packed
            like that for {cb.setups.slowChecks.blockedMin.link.join(' to ')} minutes under ticket checks. Queen&apos;s Road, where 7 died, never
            is. We assume Queen&apos;s Road is 18 m wide and Link Road 8 m, and that largely explains the difference.
          </li>
          <li>
            <strong>Every gate open at full speed:</strong> crush density for {cb.setups.allOpen.minutesAtCrushAnywhere.join(' to ')} minutes in
            all instead of {cb.setups.slowChecks.minutesAtCrushAnywhere.join(' to ')}. Only Gates 8, 9 and 21 reach it in all 3 runs. The model
            suggests opening every gate early would have lowered the risk, not removed it.
          </li>
          <li>
            <strong>Only Gates 2, 7 and 18 open</strong> (reports say three opened, not which): crush in all 3 runs at Gates{' '}
            {cb.setups.threeOpen.gates.filter((g) => g.crushRuns === g.runs).map((g) => g.gate.slice(1)).join(', ')}, and Link Road packed
            across for up to {cb.setups.threeOpen.blockedMin.link[1]} minutes. We chose which gates open, so this only tests how far the queues
            spread.
          </li>
          <li>
            <strong>What changed:</strong> our first run sent everyone to the nearest gate and had 30% coming from the Vidhana Soudha side. It
            flagged {cb.before.flagged.length} gates and missed 6 and 18. We changed the inputs because most people came by the two metro
            stations (the team&apos;s local knowledge) and crowds do move between gates. Gate 6 is now flagged only because nearly every gate is.
          </li>
        </ul>
        <figure className="backtest-map">
          <img
            src="/backtests/chinnaswamy-all-open.svg"
            alt="The same map with every gate open at full speed: smaller, lighter black areas, darkest at Gates 7 to 9 and Gate 21."
          />
        </figure>
        <h3>At the crowd that came: 2 and 3 lakh people</h3>
        <p>
          Reports put 2 to 3 lakh people around the stadium. We ran both, with the stadium taking 35,000 and shutting its gates when full.
          Each setup is 3 runs.
        </p>
        <ReplayVideo />
        <p>The same run on one map: black is where it was at crush density, and darker is longer.</p>
        <figure className="backtest-map">
          <img
            loading="lazy"
            src="/backtests/chinnaswamy-three-open-3-lakh.svg"
            alt="The same map with 3 lakh people and only Gates 2, 7 and 18 open: Queen's Road and Link Road are black from end to end between their gates, and so are the roads at their north and south ends."
          />
        </figure>
        <ul>
          <li>
            <strong>Only Gates 2, 7 and 18 open:</strong> the stadium fills at about {big(300000).fullAt} to {big(200000).fullAt}, with{' '}
            {lakh(big(200000).outside)} to {lakh(big(300000).outside)} lakh people still outside. At the worst moment Link Road is blocked from end to end
            between its gates ({cb.roadM.link} m), and so is Queen&apos;s Road ({cb.roadM.queens} m). Some 10 m stretch of Link Road is blocked for{' '}
            {big(200000).link.blockedMin[0]} to {big(300000).link.blockedMin[1]} minutes, and of Queen&apos;s Road for {big(200000).queens.blockedMin[0]} to{' '}
            {big(300000).queens.blockedMin[1]}.
          </li>
          <li>
            <strong>Ticket checks at every gate:</strong> the stadium fills at about {big(300000, 'slowChecks').fullAt}.
            Queen&apos;s Road is blocked from end to end at the worst. On Link Road only one {big(300000, 'slowChecks').link.longestM} m stretch ever is, for{' '}
            {big(200000, 'slowChecks').link.blockedMin[0]} to {big(300000, 'slowChecks').link.blockedMin[1]} minutes, and it keeps most people out of the rest
            of that road.
          </li>
          <li>
            <strong>This is not a test of the model.</strong> With that many people outside a full stadium every gate reaches crush density, so it does not
            pick out the gates where people died. It shows what such a crowd does to streets this size. The shares by which people arrive are
            the team&apos;s local knowledge, which three gates opened is our choice, the model&apos;s density stops at 8 people/m², and nobody in it gives
            up and leaves.
          </li>
        </ul>
        <p className="muted small">
          Limits: in the model people head for the nearest gate by walking distance and move to a less crowded one if that is quicker. On the
          day people also broke gates open (Gates 1, 2 and 21, in a government report) and were turned away. We took the arrival peak from the
          reported timeline, so the time (crush at most gates from about 15:15 in the model, {cb.reported.time} reported) is not a test.{' '}
          {cb.crowd.toLocaleString('en-IN')} people at the gates is an assumption; reports say 2 to 3 lakh were around the stadium. The
          model&apos;s density stops at 8 people/m², and it has no crush forces.
          Each setup is 3 runs. <a href="/plan?demo=backtest-chinnaswamy">Run it</a> yourself (the ticket-checks setup, 40,000 people for three and
          a half hours, one to three minutes in the browser); sources and every input are in docs/backtest-chinnaswamy.md, and scripts/backtest-chinnaswamy re-runs it.
        </p>
      </section>

      <footer className="home-foot">
        <p className="disclaimer">Flags risky spots. Does not certify an event as safe.</p>
        <a href="/plan">Open the tool</a> · <a href="/demos">Demos</a>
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
