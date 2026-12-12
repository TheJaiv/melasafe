import { EXAMPLE_HREF, PLAN_HREF } from './flow'
import { STEPS } from './Steps'
import './home.css'

const GETS = [
  ['Parking', 'Where cars park, how many fit, and how many will not.'],
  ['Banners', 'Where each sign goes and which way its arrow points.'],
  ['Barricades and volunteers', 'Where to put them, and from what time.'],
  ['Print and share', 'A one-page plan, banners to print, and a message for WhatsApp.'],
]

/** Front page (B18): what this is, who it is for, and two ways in. */
export function Home() {
  return (
    <main className="home">
      <header className="home-head">
        <p className="home-name">MelaSafe</p>
        <h1>Plan where your crowd parks, walks and queues, before the day.</h1>
        <p className="home-for">For melas, temples, pandals, housing societies and college fests.</p>
        <div className="row home-actions">
          <a className="btn btn-main" href={PLAN_HREF}>
            Plan my event
          </a>
          <a className="btn" href={EXAMPLE_HREF}>
            See an example plan
          </a>
        </div>
        <p className="muted small">The example is the Brahma Temple at Pushkar on Kartik Purnima morning, with an estimated crowd.</p>
      </header>

      <section className="home-section">
        <h2>What you get</h2>
        <dl className="home-gets">
          {GETS.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="home-section">
        <h2>Three steps</h2>
        <ol className="home-steps">
          {STEPS.map((s) => (
            <li key={s.id}>
              <strong>{s.label}.</strong> {s.hint}
            </li>
          ))}
        </ol>
      </section>

      <footer className="home-foot">
        <p className="disclaimer">Flags risky spots. Does not certify an event as safe.</p>
        <a href="/demos">Demos</a> · <a href="/validation">Validation</a> · <a href="/status">Build status</a>
      </footer>
    </main>
  )
}
