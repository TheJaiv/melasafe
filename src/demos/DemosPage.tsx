import type { Scenario } from '../shared/types'
import { arrivalWindowText } from '../app/eventPlanView'
import { DemoMap, DemoMapKey } from './DemoMap'
import { SHOWN_DEMOS, type Demo } from './demos'
import './demos.css'

// /demos: ready-made venues, one click each to open and run in the main app (task B13).

const KIND_LABEL: Record<Demo['kind'], string> = {
  real: 'Real venue',
  example: 'Sample venue',
  generated: 'Generated venue',
}

const MODE_LABEL: Record<Scenario['mode'], string> = {
  normal: 'Steady arrivals',
  rush: 'Sudden rush',
  'exit-all': 'Everyone leaves at once',
}

function scenarioLine(s: Scenario): string {
  const n = (v: number) => v.toLocaleString('en-IN')
  const when = s.mode === 'exit-all' ? '' : `, ${arrivalWindowText(s)}`
  return `${MODE_LABEL[s.mode]}: ${n(s.walkers)} on foot, ${n(s.cars)} cars, ${n(s.twoWheelers)} two-wheelers${when}.`
}

function DemoCard({ d }: { d: Demo }) {
  return (
    <li className="demo-card">
      <h3>{d.title}</h3>
      <DemoMap id={d.id} title={d.title} />
      <p>{scenarioLine(d.scenario)}</p>
      <p className="demo-kind">{d.id.startsWith('backtest') ? 'Rebuilt from public reports' : KIND_LABEL[d.kind]}</p>
      <details className="demo-source">
        <summary>Where this comes from</summary>
        <p>{d.source}</p>
      </details>
      <a className="btn btn-main" href={`/plan?demo=${d.id}`}>
        Open and run
      </a>
    </li>
  )
}

export function DemosPage() {
  const venues = SHOWN_DEMOS.filter((d) => !d.id.startsWith('backtest'))
  const backtests = SHOWN_DEMOS.filter((d) => d.id.startsWith('backtest'))
  return (
    <main className="demos">
      <p>
        <a href="/">Back to MelaSafe</a>
      </p>
      <h1>Demos</h1>
      <p className="demos-lead">
        Each picture shows where the crowd packs in that demo. Open one and the simulation starts on the map; you can then change the layout or the
        crowd and run it again.
      </p>
      <DemoMapKey />
      <section>
        <h2>Venues</h2>
        <ul className="demo-list">
          {venues.map((d) => (
            <DemoCard key={d.id} d={d} />
          ))}
        </ul>
      </section>
      {backtests.length > 0 && (
        <section>
          <h2>Back-tests: real crushes, rebuilt</h2>
          <p className="demos-lead">
            Real crushes rebuilt from public reports, to see whether the model finds the spot where it happened: the Elphinstone Road footbridge in
            Mumbai (2017), as it was and with the changes the inquiry recommended, and Chinnaswamy Stadium in Bengaluru (2025).
          </p>
          <ul className="demo-list">
            {backtests.map((d) => (
              <DemoCard key={d.id} d={d} />
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

export default DemosPage
