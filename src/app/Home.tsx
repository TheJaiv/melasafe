import { EXAMPLE_HREF, PLAN_HREF } from './flow'
import { densityBand } from './scenario'
import { Mark } from './Mark'
import { STEPS } from './Steps'
import './home.css'

const GETS = [
  ['Safe limit', 'How many people the place can hold, as a range, and what sets it.'],
  ['Permission annexure', 'Laid out under NDMA’s plan headings, in English or Hindi. What the model cannot know is left for you to fill in.'],
  ['Site plan', 'Where cars park and how many will not fit, and where banners, barricades and volunteers go, from what time.'],
  ['Print and share', 'A one-page plan, banners to print, and a message for WhatsApp.'],
]

// The two pictures and their figures come from scripts/home-figure.ts (the Pushkar demo). Re-run it and
// update this text if the engine or the demo changes.
const PICTURES = [
  {
    src: '/home/pushkar-claimed.svg',
    title: '6,700 people claimed',
    result: '99 minutes with a spot at crush risk.',
    alt: 'Plan of the temple ground with 6,700 people: dense red and dark red patches where the crowd is packed at crush risk.',
  },
  {
    src: '/home/pushkar-safe.svg',
    title: '1,600 people, within the safe limit',
    result: 'No minute at crush risk.',
    alt: 'The same plan with 1,600 people: the crowd is spread out, with no red patches.',
  },
]

/** People per m² at the bottom of each band, for the key under the pictures. */
const KEY: [number, string][] = [
  [0, 'under 3 people per m²'],
  [3, '3 to 5'],
  [5, '5 to 7'],
  [7, '7 or more'],
]

/** Front page (B18, B23a): check the crowd before signing the permission. */
export function Home() {
  return (
    <main className="home">
      <div className="home-top">
        <header className="home-head">
          <p className="home-name">
            <Mark />
            MelaSafe
          </p>
          <h1>Check the crowd before you sign the permission.</h1>
          <p className="home-for">
            MelaSafe simulates your event on a map and says how many people the place can safely hold. For the officer who approves a mela, temple
            event or pandal, and the organiser who applies.
          </p>
          <div className="row home-actions">
            <a className="btn btn-main" href={PLAN_HREF}>
              Check my event
            </a>
            <a className="btn" href={EXAMPLE_HREF}>
              See an example plan
            </a>
          </div>
        </header>

        <section className="home-section">
          <h2>The same ground, the same morning</h2>
          <p className="home-note">Brahma Temple at Pushkar on Kartik Purnima, as simulated at 05:52. The crowd of 6,700 is an estimate.</p>
          <div className="home-pair">
            {PICTURES.map((p) => (
              <figure key={p.src}>
                <img src={p.src} alt={p.alt} width={460} height={400} />
                <figcaption>
                  <strong>{p.title}</strong>
                  <span>{p.result}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <ul className="home-key">
            {KEY.map(([density, label]) => (
              <li key={label}>
                <span className="band" style={{ background: densityBand(density).color }} /> {label}
              </li>
            ))}
          </ul>
          <p className="home-note">The model holds this layout at about 1,600 to 1,700 people, most arriving within 24 minutes.</p>
        </section>
      </div>

      <section className="home-section">
        <h2>The crowd that comes is often not the crowd in the permission</h2>
        <p className="home-note">
          At Hathras in 2024, permission was sought for about 80,000 people. 2.5 to 3 lakh came, and 121 died. (
          <a href="https://theprint.in/india/hathras-stampede-judicial-panel-faults-organisers-mismanagement-negligence-by-officials/2535514">
            ThePrint
          </a>
          )
        </p>
      </section>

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
        <nav>
          <a href="/demos">Demos</a>
          <a href="/validation">How close the model is to lab data</a>
          <a href="/status">Build status</a>
        </nav>
      </footer>
    </main>
  )
}
