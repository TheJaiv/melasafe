import type { Scenario } from '../shared/types'
import { arrivalWindowText } from '../app/eventPlanView'
import { expectedPeople } from '../sim/safeLimit'
import cardLines from './cardLines.json'
import { DemoMap, DemoMapKey } from './DemoMap'
import { CARD_DEMOS, type Demo } from './demos'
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
  // The crowd is everyone the demo runs (B46), as its result counts them: 6,700 at Pushkar, 5,000 of them on foot.
  const all = expectedPeople(s)
  const how = all === s.walkers ? (s.cars + s.twoWheelers === 0 ? 'all on foot' : `on foot, with ${n(s.cars)} cars and ${n(s.twoWheelers)} two-wheelers`) : `${n(s.walkers)} on foot, the rest in ${n(s.cars)} cars and on ${n(s.twoWheelers)} two-wheelers`
  return `${MODE_LABEL[s.mode]}: ${n(all)} people, ${how}${when}.`
}

function DemoCard({ d }: { d: Demo }) {
  return (
    <li className="demo-card">
      <h3>{d.title}</h3>
      <DemoMap id={d.id} title={d.title} />
      <p className="demo-verdict">{(cardLines as Record<string, string>)[d.id]}</p>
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
  return (
    <main className="demos">
      <p>
        <a href="/">Back to MelaSafe</a>
      </p>
      <h1>Demos</h1>
      <p className="demos-lead">
        Each picture shows where the crowd packs in that demo. Open one to see its result at once; the simulation then runs again on
        your device to check it, and you can change the layout or the crowd. The back-tests are real crushes rebuilt from public reports, to see whether
        the model finds the spot where it happened.
      </p>
      <DemoMapKey />
      <ul className="demo-list">
        {CARD_DEMOS.map((d) => (
          <DemoCard key={d.id} d={d} />
        ))}
      </ul>
    </main>
  )
}

export default DemosPage
