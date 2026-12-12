import { useEffect, useRef, useState, type FormEvent } from 'react'
import { findDemo } from '../../demos/demos'
import { toLatLng } from '../../shared/geo'
import type { LatLng, Layout, Vec2 } from '../../shared/types'
import { Mark } from '../Mark'
import { placeAt } from '../newPlace'
import { PlaceSearch } from '../PlaceSearch'
import { fetchTileMap, ROAD_RADIUS_M, withRoads } from '../tileRoads'
import { Answer } from './Answer'
import { PlaceMap } from './PlaceMap'
import {
  DEFAULT_START,
  destination,
  inArea,
  MAX_PEOPLE,
  parseCount,
  type Run,
  simpleScenario,
  waysIn,
  withChange,
  withDestination,
  withQueue,
  withWayIn,
} from './simple'
import './simple.css'

type Screen = 'place' | 'go' | 'come' | 'people' | 'answer'
const STEP: Record<Screen, number> = { place: 1, go: 2, come: 2, people: 3, answer: 4 }
const TITLE: Record<Screen, string> = {
  place: 'Where is your event?',
  go: 'Where do people go?',
  come: 'Where do they come from?',
  people: 'How many people?',
  answer: 'The answer',
}

// No place yet: far from anywhere, so the first pick always starts an empty layout.
const NOWHERE: Layout = {
  version: 1,
  name: '',
  origin: { lat: 0, lng: 0 },
  walkArea: { min: { x: 0, y: 0 }, max: { x: 0, y: 0 } },
  elements: [],
  roads: { nodes: [], segments: [] },
}

/** /check (B26): four questions, one per screen, then the answer. It keeps its own drawing and never writes the
 * Expert view's saved one; "Open in Expert view" asks first. */
export default function SimpleFlow() {
  const [screen, setScreen] = useState<Screen>('place')
  const [layout, setLayout] = useState<Layout | null>(null)
  const [adding, setAdding] = useState(false)
  const [people, setPeople] = useState('')
  const [hours, setHours] = useState(2)
  const [queue, setQueue] = useState('')
  const [startClock, setStartClock] = useState(DEFAULT_START)
  const [run, setRun] = useState<Run | null>(null)
  const [message, setMessage] = useState('')
  /** The map's buildings around the drawing's origin (B30). `list` is null if the tiles would not load. */
  const [map, setMap] = useState<{ origin: LatLng; list: Vec2[][] | null } | null>(null)
  const roads = useRef<AbortController | null>(null)

  // Each screen is a history entry, so the phone's back button goes to the last question, not off the site.
  useEffect(() => {
    history.replaceState({ screen: 'place' }, '')
    const back = (e: PopStateEvent) => {
      setMessage('')
      setScreen((e.state as { screen?: Screen } | null)?.screen ?? 'place')
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  function go(next: Screen) {
    history.pushState({ screen: next }, '')
    setMessage('')
    setAdding(false)
    setScreen(next)
    window.scrollTo({ top: 0 })
  }

  /** Roads and buildings for the place, from the map's tiles, as App.tsx loads them. */
  function loadRoads(origin: LatLng) {
    roads.current?.abort()
    const ctrl = new AbortController()
    roads.current = ctrl
    const timer = setTimeout(() => ctrl.abort(), 20_000)
    fetchTileMap(origin, ROAD_RADIUS_M, ctrl.signal)
      .then(({ roads: r, buildings }) => {
        if (roads.current !== ctrl) return
        setMap({ origin, list: buildings })
        setLayout((l) => (l && l.origin.lat === origin.lat && l.origin.lng === origin.lng ? withRoads(l, r) : l))
      })
      .catch(() => {
        if (roads.current === ctrl) setMap({ origin, list: null }) // the answer says the buildings are missing
      })
      .finally(() => clearTimeout(timer))
  }

  function pick(place: { name: string; lat: number; lng: number }) {
    const next = placeAt(layout ?? NOWHERE, place)
    setLayout(next)
    // A moved origin needs the map again even when the drawing is kept, or the check waits for buildings for ever.
    if (!layout || next.elements.length === 0 || next.origin.lat !== layout.origin.lat || next.origin.lng !== layout.origin.lng) loadRoads(next.origin)
    go('go')
  }

  async function example() {
    const demo = findDemo('pushkar')!
    setMessage('Opening the example…')
    setRun({ layout: await demo.load(), scenario: demo.scenario, example: true, changes: [] })
    go('answer')
  }

  function tapDestination(p: Vec2) {
    if (!layout) return
    setMessage('')
    if (inArea(layout, p)) return setLayout(withDestination(layout, p))
    // Outside the dashed box: the search landed a little off. Move the box there and start the drawing again.
    const origin = toLatLng(p, layout.origin)
    setLayout(withDestination({ ...layout, origin, elements: [], roads: { nodes: [], segments: [] } }, { x: 0, y: 0 }))
    loadRoads(origin)
  }

  function tapWayIn(p: Vec2) {
    if (!layout) return
    if (!inArea(layout, p)) return setMessage('Tap inside the dashed box, where people walk into it.')
    setMessage('')
    setLayout(withWayIn(layout, p, adding))
    setAdding(false)
  }

  function check(e: FormEvent) {
    e.preventDefault()
    if (!layout) return
    const count = parseCount(people)
    if (!count) return setMessage('Type the number of people, for example 2000.')
    if (count > MAX_PEOPLE) return setMessage(`This quick check goes up to ${MAX_PEOPLE.toLocaleString('en-IN')} people.`)
    const perMin = queue.trim() ? parseCount(queue) : null
    if (queue.trim() && !perMin) return setMessage('Type how many get in each minute as a whole number, or leave it empty.')
    setRun({ layout: withQueue(layout, perMin), scenario: simpleScenario(count, hours, startClock), example: false, changes: [] })
    go('answer')
  }

  // The check waits for the buildings of the place it is about, so it never answers without them first.
  const at = run?.layout.origin
  const buildings = !run || run.example ? null : map && at && map.origin.lat === at.lat && map.origin.lng === at.lng ? map.list : 'loading'

  const ready = screen === 'place' || (screen === 'answer' ? !!run : !!layout)
  const shown: Screen = ready ? screen : 'place'
  const withMap = shown !== 'place' && shown !== 'people'

  return (
    <div className={`simple simple-${shown}${withMap ? ' simple-has-map' : ''}`}>
      <header className="simple-head">
        <p className="simple-brand">
          <a href="/">
            <Mark />
            MelaSafe
          </a>
          <span className="muted">Step {STEP[shown]} of 4</span>
        </p>
        {shown !== 'place' && (
          <button type="button" className="link-button simple-back" onClick={() => history.back()}>
            Back
          </button>
        )}
        <h1>{TITLE[shown]}</h1>
      </header>

      {shown === 'place' && (
        <div className="simple-body">
          <p>Check a crowd before the day. Answer four questions and you get:</p>
          <ul className="simple-actions">
            <li>Is it safe, and how many people the place can hold</li>
            <li>Up to three things to do, and fixes to try if it is not safe</li>
            <li>A plan to print, banners and volunteer cards</li>
            <li>A message to share on WhatsApp</li>
          </ul>
          <p className="simple-hint">Search for the ground, temple, society or street.</p>
          <PlaceSearch onPick={pick} />
          <button type="button" className="btn simple-big" onClick={() => void example()}>
            See an example
          </button>
          {message && <p role="status">{message}</p>}
          <nav className="simple-links" aria-label="More on MelaSafe">
            <a href="/demos">All example events</a>
            <a href="/validation">How accurate is it?</a>
            <a href="/plan">Expert view: draw walls, gates and parking</a>
          </nav>
          <p className="small muted">Flags risky spots. Does not certify an event as safe.</p>
        </div>
      )}

      {shown === 'go' && layout && (
        <>
          <div className="simple-body">
            <p className="simple-hint">Tap the map once, where the crowd is heading: the stage, the darshan area, the lawn.</p>
            <p className="small muted">The dashed box is the 300 × 300 m we check. Tap outside it to move it there.</p>
            {message && <p role="status">{message}</p>}
            <button type="button" className="btn btn-main simple-big" disabled={!destination(layout)} onClick={() => go('come')}>
              Next
            </button>
          </div>
          <PlaceMap layout={layout} onTap={tapDestination} />
        </>
      )}

      {shown === 'come' && layout && (
        <>
          <div className="simple-body">
            <p className="simple-hint">
              {adding ? 'Now tap the next way in.' : 'Tap once, where people walk in from: a gate, a lane, a bus stop.'}
            </p>
            {message && <p role="status">{message}</p>}
            <button type="button" className="btn btn-main simple-big" disabled={waysIn(layout).length === 0} onClick={() => go('people')}>
              Next
            </button>
            {waysIn(layout).length > 0 && (
              <button type="button" className="btn simple-big" aria-pressed={adding} onClick={() => setAdding((a) => !a)}>
                {adding ? 'Cancel adding' : 'Add another way in'}
              </button>
            )}
          </div>
          <PlaceMap layout={layout} onTap={tapWayIn} />
        </>
      )}

      {shown === 'people' && (
        <form className="simple-body" onSubmit={check} noValidate>
          <label className="simple-field">
            <span>People expected</span>
            <input inputMode="numeric" autoComplete="off" value={people} onChange={(e) => setPeople(e.target.value)} placeholder="2000" />
          </label>
          <fieldset className="simple-hours">
            <legend>Over how long do they arrive?</legend>
            {[1, 2, 4].map((h) => (
              <button type="button" key={h} className={hours === h ? 'btn simple-on' : 'btn'} aria-pressed={hours === h} onClick={() => setHours(h)}>
                {h} {h === 1 ? 'hour' : 'hours'}
              </button>
            ))}
          </fieldset>
          <label className="simple-field">
            <span>Starting at</span>
            <input type="time" value={startClock} onChange={(e) => setStartClock(e.target.value)} />
          </label>
          <label className="simple-field">
            <span>Do people queue to get in? How many a minute?</span>
            <input inputMode="numeric" autoComplete="off" value={queue} onChange={(e) => setQueue(e.target.value)} placeholder="Leave empty if no queue" />
          </label>
          <p className="small muted">Counted as a rush: most people come close together, in the middle of that time.</p>
          {message && <p role="alert">{message}</p>}
          <button type="submit" className="btn btn-main simple-big">
            Check
          </button>
        </form>
      )}

      {shown === 'answer' && run && (
        <Answer
          layout={run.layout}
          scenario={run.scenario}
          example={run.example}
          buildings={buildings}
          changes={run.changes}
          onUse={(f) => {
            setRun(withChange(run, f))
            window.scrollTo({ top: 0 })
          }}
          onUndo={() => run.before && setRun(run.before)}
        />
      )}
    </div>
  )
}
