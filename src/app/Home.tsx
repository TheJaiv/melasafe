import type { ReactNode } from 'react'
import { CHECK_HREF, EXAMPLE_HREF, PLAN_HREF } from './flow'
import { CrowdScene } from './home/CrowdScene'
import { densityBand } from './scenario'
import { Mark } from './Mark'
import { DarkSwitch } from './DarkSwitch'
import './home.css'

// Every Pushkar figure on this page is in this block. The pictures and figures come from scripts/home-figure.ts, and the sample
// verdict, actions, banner, volunteer card and message are what the app prints for the same example. Update them if the
// engine or the demo changes.
const PUSHKAR = {
  claimed: {
    src: '/home/pushkar-claimed.svg',
    title: '6,700 people claimed',
    result: '99 minutes with a spot at crush risk.',
    alt: 'Plan of the temple ground with 6,700 people: dense red and dark red patches where the crowd is packed at crush risk.',
  },
  safe: {
    src: '/home/pushkar-safe.svg',
    title: '1,600 people, within the safe limit',
    result: 'No minute at crush risk.',
    alt: 'The same plan with 1,600 people: the crowd is spread out, with no red patches.',
  },
  scene: 'Brahma Temple at Pushkar on Kartik Purnima, as simulated at 05:52. The crowd of 6,700 is an estimate.',
  holds: 'about 1,600 to 1,700 people',
  crush: 'near the sanctum, 5:51 to 7:30 AM',
  actions: [
    '5:51 to 7:30 AM: pause entry at the sanctum and let people in in batches.',
    'Have 12 volunteers in place before 5:49 AM.',
    '66 cars will not fit: ask guests to share cars or come by auto, or find more parking.',
  ],
  parking: '66 cars find no space.',
  banners: 'S1 to S4, to lead cars to it.',
  volunteers: '12 people at 4 posts, 5:49 AM to 7:30 AM.',
  banner: 'S1, for cars. Put it near the main steps (north).',
  card: {
    post: 'V1 · 6 people',
    place: 'near the main steps (north)',
    duty: 'keep the gate clear; stop entry if people stand still inside.',
    time: '5:49 AM to 7:30 AM',
    stop: 'if more have gone in: 200 by 5:30, 800 by 6:00, 1,400 by 6:30.',
  },
  message: [
    'Kartik Purnima morning at Brahma Temple, Pushkar Mela: it starts at 5:00 AM.',
    'Please come in by the main steps (north).',
    'Parking: please use Parking ground.',
    'Please walk slowly, do not push, and keep children by the hand.',
  ],
}

const PICTURES = [PUSHKAR.claimed, PUSHKAR.safe]

/** People per m² at the bottom of each band, for the key under the pictures. */
const KEY: [number, string][] = [
  [0, 'under 3 people per m²'],
  [3, '3 to 5'],
  [5, '5 to 7'],
  [7, '7 or more'],
]

const QUESTIONS = ['Where is your event?', 'Where do people go?', 'Where do they come from?', 'How many people, and over how long?']

/** One thing the app gives you: its name, a line on it, and a sample made from the Pushkar example. */
function Feature({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="home-feature">
      <h3>{title}</h3>
      <p>{text}</p>
      <div className="home-sample">{children}</div>
    </section>
  )
}

/** Front page (B18, B23a, B33, B38): links at the top, one button to make an event, a moving crowd, then what you get. */
export function Home() {
  return (
    <main className="home home-front">
      <header className="home-bar">
        <p className="home-name">
          <Mark />
          MelaSafe
        </p>
        <nav aria-label="More on MelaSafe">
          <a href="/demos">Example events</a>
          <a href="/validation">How accurate is it?</a>
          <a href={PLAN_HREF}>Full planner</a>
        </nav>
      </header>

      <div className="home-hero">
        <div className="home-head">
          <h1>Check the crowd before you sign the permission.</h1>
          <p className="home-for">
            MelaSafe simulates your event on a map and says how many people the place can safely hold. For the officer who approves a mela, temple
            event or pandal, and the organiser who applies.
          </p>
          <div className="home-modes">
            <a className="home-mode home-mode-main" href={CHECK_HREF}>
              <strong>Quick check</strong>
              <span>Four questions. Is it safe, and how many fit.</span>
            </a>
            <a className="home-mode" href={PLAN_HREF}>
              <strong>Full planner</strong>
              <span>Draw walls, gates and parking, watch the crowd, try fixes.</span>
            </a>
          </div>
          <p className="home-note small">
            No sign-up. <a href={EXAMPLE_HREF}>See an example plan</a>
          </p>
          <p className="home-note small muted">The moving dots are a drawing. Your own event is simulated on its real map.</p>
        </div>
        <CrowdScene />
      </div>

      <section className="home-section">
        <h2>Four questions</h2>
        <ol className="home-steps">
          {QUESTIONS.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ol>
      </section>

      <section className="home-section">
        <h2>See where the crowd packs</h2>
        <p className="home-note">
          The same ground, the same morning: {PUSHKAR.scene}
        </p>
        <div className="home-pair">
          {PICTURES.map((p) => (
            <figure key={p.src}>
              <img src={p.src} alt={p.alt} width={460} height={400} loading="lazy" />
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
      </section>

      <section className="home-section">
        <h2>What you get</h2>
        <p className="home-note">The samples are from that Pushkar example.</p>
        <div className="home-gets-grid">

          <Feature title="Know how many it can hold" text="A plain verdict, a safe number as a range, and where and when the crush starts.">
            <p className="home-verdict">Not safe</p>
            <p>
              <strong>Holds safely:</strong> {PUSHKAR.holds}
            </p>
            <p>
              <strong>Crush risk:</strong> {PUSHKAR.crush}
            </p>
          </Feature>
          <Feature title="Know what to do, and when" text="Up to three actions, with times and numbers.">
            <ol>
              {PUSHKAR.actions.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ol>
          </Feature>
          <Feature title="Parking and site plan" text="Where cars park and how many will not fit, and where banners, barricades and volunteers go, from what time.">
            <p>
              <strong>Parking ground:</strong> {PUSHKAR.parking}
            </p>
            <p>
              <strong>Banners:</strong> {PUSHKAR.banners}
            </p>
            <p>
              <strong>Volunteers:</strong> {PUSHKAR.volunteers}
            </p>
          </Feature>
          <Feature title="Banners to print" text="One page for each banner, with where to put it up.">
            <div className="home-banner">
              <p>Parking ground</p>
              <span>{PUSHKAR.banner}</span>
            </div>
          </Feature>
          <Feature title="Volunteer cards" text="A card for each post: place, duty, time, and when to stop entry.">
            <p>
              <strong>{PUSHKAR.card.post}</strong>
            </p>
            <p>
              <strong>Place:</strong> {PUSHKAR.card.place}
            </p>
            <p>
              <strong>Duty:</strong> {PUSHKAR.card.duty}
            </p>
            <p>
              <strong>Time:</strong> {PUSHKAR.card.time}
            </p>
            <p>
              <strong>Stop entry</strong> {PUSHKAR.card.stop}
            </p>
          </Feature>
          <Feature title="A message for your guests" text="Ready for WhatsApp: which way to come in and where to park. You choose who gets it.">
            {PUSHKAR.message.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </Feature>
          <Feature title="Paper for the permission" text="A one-page plan, and an annexure to attach to the application.">
            <p>
              <strong>Permission annexure</strong>
            </p>
            <p>Laid out under NDMA’s plan headings, in English or Hindi. What the model cannot know is left for you to fill in.</p>
          </Feature>
        </div>
        <p className="home-note">
          In the <a href={PLAN_HREF}>Full planner</a> you can watch the crowd move, draw walls, gates and parking, try a safer layout, see what happens if
          more people come, and check the traffic around the place.
        </p>
      </section>

      <section className="home-section">
        <h2>The crowd that comes is often not the crowd in the permission</h2>
        <p className="home-note">
          At Hathras in 2024, permission was sought for about 80,000 people. 2.5 to 3 lakh came, and 121 died. (
          <a href="https://theprint.in/india/hathras-stampede-judicial-panel-faults-organisers-mismanagement-negligence-by-officials/2535514">
            ThePrint
          </a>
          )
        </p>
        <div className="row home-actions">
          <a className="btn btn-main home-create" href={CHECK_HREF}>
            Start a quick check
          </a>
          <a className="btn" href={PLAN_HREF}>
            Open the full planner
          </a>
        </div>
      </section>

      <footer className="home-foot">
        <p className="disclaimer">Flags risky spots. Does not certify an event as safe.</p>
        <nav>
          <a href="/status">Build status</a>
          <DarkSwitch />
        </nav>
      </footer>
    </main>
  )
}
