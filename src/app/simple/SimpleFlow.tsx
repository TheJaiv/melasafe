import { DarkSwitch } from '../DarkSwitch'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { findDemo } from '../../demos/demos'
import { toLatLng } from '../../shared/geo'
import type { LatLng, Layout, Vec2 } from '../../shared/types'
import { Mark } from '../Mark'
import { placeAt } from '../newPlace'
import { buildingUnder, entranceQuestion, entrancesOf, type Paths, setOpenGround } from '../entrances'
import { EntranceList } from '../EntranceQuestion'
import { PlaceSearch } from '../PlaceSearch'
import { area } from '../tileBuildings'
import { GROUND_SIZES_M, groundUnder, inside, middleOf, squareAt } from './openGround'
import { PAGES } from '../results/findings'
import { sameShape } from '../tileBuildings'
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
  withEdge,
  withEntrance,
  withQueue,
  withWayIn,
} from './simple'
import './simple.css'

type Screen = 'place' | 'go' | 'enter' | 'come' | 'people' | 'answer'
/** The four questions of the front page. The way in belongs to "where do people go"; the answer is no question. */
const STEP: Record<Exclude<Screen, 'answer'>, number> = { place: 1, go: 2, enter: 2, come: 3, people: 4 }
const TITLE: Record<Screen, string> = {
  place: 'Where is your event?',
  go: 'Where do people go?',
  enter: 'Where do people go in?',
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

const QUESTIONS = ['Place', 'Where they go', 'Where they come from', 'How many'] as const
/** Next, or what to do first: pale and saying "Tap the map first" until the map has been tapped (B39). */
function Next({ ready, onClick }: { ready: boolean; onClick: () => void }) {
  return (
    <button type="button" className="btn btn-main simple-big" disabled={!ready} onClick={onClick}>
      {ready ? 'Next' : 'Tap the map first'}
    </button>
  )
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
  /** The map's buildings around the drawing's origin (B30), and its paths (A38). `list` is null if the tiles would not load. */
  const [map, setMap] = useState<{ origin: LatLng; list: Vec2[][] | null; paths?: Paths } | null>(null)
  const roads = useRef<AbortController | null>(null)
  /** The square the tap made, kept while the building's outline stands in for it (B37), so it can be put back. */
  const [square, setSquare] = useState<Vec2[] | null>(null)
  const ownShape = useRef(false)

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
      .then(({ roads: r, buildings, ...paths }) => {
        if (roads.current !== ctrl) return
        setMap({ origin, list: buildings, paths })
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

  // A place on a building has the building's outline as its edge (B37), as soon as the map's buildings are there, with an Undo.
  const place = layout && destination(layout)
  useEffect(() => {
    if (!layout || !place || !map?.list || ownShape.current || square || (screen !== 'go' && screen !== 'enter')) return
    if (map.origin.lat !== layout.origin.lat || map.origin.lng !== layout.origin.lng) return
    const outline = buildingUnder(place, map.list)
    if (!outline || sameShape(place.points, outline)) return
    setSquare(place.points)
    setLayout(withEdge(layout, outline))
  }, [map, place, screen])

  // A42: open ground takes its real size. The map's lawn or pitch under the place, when it has one.
  const grounds = layout && map?.paths && map.origin.lat === layout.origin.lat && map.origin.lng === layout.origin.lng ? map.paths.openGround : undefined
  const ground = layout && place && grounds ? groundUnder(middleOf(place.points), grounds, layout.walkArea) : null

  function shapeGround(points: Vec2[], placeId: string) {
    if (!layout) return
    ownShape.current = true // B37 must not swap the ground for a building that stands on it
    setSquare(null)
    setMessage('')
    setLayout(setOpenGround(withEdge(layout, points), placeId, true))
  }

  function toggleOpen() {
    if (!layout || !place) return
    setAdding(false)
    setMessage('')
    if (place.open) return setLayout(setOpenGround(layout, place.id, false))
    if (ground) return shapeGround(ground.points, place.id)
    setLayout(setOpenGround(layout, place.id, true))
  }

  function tapDestination(p: Vec2) {
    if (!layout) return
    setMessage('')
    setSquare(null)
    ownShape.current = false
    if (inArea(layout, p)) return setLayout(withDestination(layout, p))
    // Outside the dashed box: the search landed a little off. Move the box there and start the drawing again.
    const origin = toLatLng(p, layout.origin)
    setLayout(withDestination({ ...layout, origin, elements: [], roads: { nodes: [], segments: [] } }, { x: 0, y: 0 }))
    loadRoads(origin)
  }

  function tapEntrance(p: Vec2) {
    if (!layout) return
    const next = withEntrance(layout, p, adding)
    if (!next) return setMessage('Tap on the edge of the marked place.')
    setMessage('')
    setLayout(next)
    setAdding(false)
  }

  function tapWayIn(p: Vec2) {
    if (!layout) return
    if (!inArea(layout, p)) return setMessage('Tap inside the dashed box, where people walk into it.')
    if (place?.open && inside(p, place.points)) return setMessage('That is on the ground itself. Tap outside its edge, where people walk from.')
    setMessage('')
    setLayout(withWayIn(layout, p, adding))
    setAdding(false)
  }

  /** "Type the number of people" goes as soon as something is typed (B39). */
  function typed(change: () => void) {
    setMessage('')
    change()
  }

  function check(e: FormEvent) {
    e.preventDefault()
    if (!layout) return
    if (entranceQuestion(layout)) return go('enter') // no run without an answer (B37), however this screen was reached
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
  if (shown === 'answer' && run)
    return (
      <Answer
        layout={run.layout}
        scenario={run.scenario}
        example={run.example}
        buildings={buildings}
        paths={Array.isArray(buildings) ? map?.paths : undefined}
        changes={run.changes}
        onUse={(f) => {
          setRun(withChange(run, f))
          window.scrollTo({ top: 0 })
        }}
        onUndo={() => run.before && setRun(run.before)}
        onAgain={() => go(run.example ? 'place' : 'people')}
        onFixWay={() => go(run.example ? 'place' : destination(run.layout)?.open ? 'come' : 'enter')}
      />
    )
  const step = STEP[shown === 'answer' ? 'place' : shown]
  const tap = { go: tapDestination, enter: tapEntrance, come: tapWayIn }[shown as string]

  return (
    <div className={`simple simple-${shown}${shown === 'place' ? '' : ' simple-has-map'}`}>
      <header className="simple-head">
        <a href="/" className="simple-brand">
          <Mark />
          MelaSafe
        </a>
        <ol className="simple-steps" aria-label={`Step ${step} of 4`}>
          {QUESTIONS.map((q, i) => (
            <li key={q} className={i + 1 === step ? 'simple-step-on' : i + 1 < step ? 'simple-step-done' : undefined} aria-current={i + 1 === step ? 'step' : undefined}>
              <span>{i + 1}</span> {q}
            </li>
          ))}
          <li>Result</li>
        </ol>
        <DarkSwitch />
      </header>

      <div className="simple-top">
        {shown !== 'place' && (
          <button type="button" className="link-button simple-back" onClick={() => history.back()}>
            Back
          </button>
        )}
        <h1>{TITLE[shown]}</h1>
      </div>

      {shown === 'place' && (
        <>
          <div className="simple-body">
            <p className="simple-hint">Search for the ground, temple, society or street.</p>
            <PlaceSearch onPick={pick} />
            <button type="button" className="btn simple-big simple-example" onClick={() => void example()}>
              See an example result
            </button>
            {message && <p role="status">{message}</p>}
            <p className="small muted">Have walls, gates or parking to draw? Use the <a href="/plan">Full planner</a>.</p>
          </div>
          <section className="simple-gets">
            <h2>Four questions, then this</h2>
            {/* What the example finds, in words that can be read at this size, over its own map (scripts/home-sim.py). */}
            <button type="button" className="simple-picture" onClick={() => void example()}>
              <img className="simple-picture-dark" src="/home/sim-hero-dark.jpg" alt="" width={1440} height={900} />
              <img className="simple-picture-light" src="/home/sim-hero-light.jpg" alt="" width={1440} height={900} />
              <span className="simple-picture-say">
                <strong>Not safe</strong>
                <span>Brahma Temple, Pushkar Mela, 6,700 people (an estimate).</span>
                <span>
                  Holds safely <b>about 1,700</b>.
                </span>
                <span>
                  Crush risk <b>5:51 to 7:30 AM</b> near the sanctum.
                </span>
              </span>
              <span className="simple-picture-open">
                Open this example <span aria-hidden="true">→</span>
              </span>
            </button>
            <ul>
              {PAGES.map((p) => (
                <li key={p.id}>
                  <h3>{p.name}</h3>
                  <p>{p.does}</p>
                </li>
              ))}
            </ul>
          </section>
          <footer className="simple-foot small">
            <p>Flags risky spots. Does not certify an event as safe.</p>
            <nav aria-label="More on MelaSafe">
              <a href="/demos">Example events</a>
              <a href="/validation">How accurate is it?</a>
            </nav>
          </footer>
        </>
      )}

      {shown === 'go' && layout && (
        <>
          <div className="simple-body">
            <p className="simple-hint">Tap the map once, where the crowd is heading: the stage, the darshan area, the lawn.</p>
            <p className="small muted">The dashed box is the 300 × 300 m we check. Tap outside it to move it there.</p>
            <p className="small simple-status" role="status">
              {message ||
                (square && (
                  <>
                    That is on a building, so we marked the whole building.{' '}
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => {
                        ownShape.current = true
                        setLayout(withEdge(layout, square))
                        setSquare(null)
                      }}
                    >
                      Undo, use a small square
                    </button>
                  </>
                ))}
            </p>
            <Next ready={!!destination(layout)} onClick={() => go('enter')} />
          </div>
        </>
      )}

      {shown === 'enter' && layout && place && (
        <>
          <div className="simple-body">
            <p className="simple-hint">
              {place.open
                ? 'No gate or door to mark: check the size, then press Next.'
                : adding
                  ? 'Now tap the edge where the next entrance is.'
                  : 'Tap the edge of the marked place, where the gate or door is. People go in only there.'}
            </p>
            <div className="simple-status simple-status-entrance" role="status">
              {message && <p>{message}</p>}
              {place.open ? (
                <>
                  <p>
                    Open ground: people can walk in from any side. Marked: about {Math.round(area(place.points)).toLocaleString('en-IN')} m².
                    {ground?.bigger && ' The ground is bigger than the box we check, so only this part counts.'}
                  </p>
                  <div className="simple-sizes" role="group" aria-label="How big is the ground?">
                    <span className="small muted">How big is it?</span>
                    {ground && (
                      <button type="button" className="btn" onClick={() => shapeGround(ground.points, place.id)}>
                        As on the map
                      </button>
                    )}
                    {GROUND_SIZES_M.map((side) => {
                      const square = squareAt(middleOf(place.points), side, layout.walkArea)
                      return (
                        <button
                          type="button"
                          className="btn"
                          key={side}
                          // A ground that swallows a way in would let those people arrive without walking.
                          disabled={waysIn(layout).some((w) => inside(w.points[0], square))}
                          onClick={() => shapeGround(square, place.id)}
                        >
                          {side} m
                        </button>
                      )
                    })}
                  </div>
                </>
              ) : entrancesOf(layout, place).length > 0 ? (
                <EntranceList layout={layout} place={place} onLayout={setLayout} />
              ) : null}
            </div>
            <Next ready={entranceQuestion(layout) === null} onClick={() => go('come')} />
            <button
              type="button"
              className="btn simple-big"
              aria-pressed={adding}
              disabled={!!place.open || entranceQuestion(layout) !== null}
              onClick={() => setAdding((a) => !a)}
            >
              {adding ? 'Cancel adding' : 'Add another entrance'}
            </button>
            <button
              type="button"
              className={place.open ? 'btn simple-big simple-on' : 'btn simple-big'}
              aria-pressed={!!place.open}
              onClick={toggleOpen}
            >
              It is open ground: people can walk in from any side
            </button>
          </div>
        </>
      )}

      {shown === 'come' && layout && (
        <>
          <div className="simple-body">
            <p className="simple-hint">
              {adding ? 'Now tap the next way in.' : 'Tap once, where people walk in from: a gate, a lane, a bus stop.'}
            </p>
            <p className="small simple-status" role="status">
              {message}
            </p>
            <Next ready={waysIn(layout).length > 0} onClick={() => go('people')} />
            <button type="button" className="btn simple-big" aria-pressed={adding} disabled={waysIn(layout).length === 0} onClick={() => setAdding((a) => !a)}>
              {adding ? 'Cancel adding' : 'Add another way in'}
            </button>
          </div>
        </>
      )}

      {shown === 'people' && (
        <form className="simple-body" onSubmit={check} noValidate>
          <label className="simple-field">
            <span>People expected</span>
            <input inputMode="numeric" autoComplete="off" value={people} onChange={(e) => typed(() => setPeople(e.target.value))} placeholder="2000" />
          </label>
          <fieldset className="simple-hours">
            <legend>Over how long do they arrive?</legend>
            {[1, 2, 4].map((h) => (
              <button type="button" key={h} className={hours === h ? 'btn tool-on' : 'btn'} aria-pressed={hours === h} onClick={() => setHours(h)}>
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
            <input inputMode="numeric" autoComplete="off" value={queue} onChange={(e) => typed(() => setQueue(e.target.value))} placeholder="Leave empty if no queue" />
          </label>
          <p className="small muted">Counted as a rush: most people come close together, in the middle of that time.</p>
          {message && <p role="alert">{message}</p>}
          <button type="submit" className="btn btn-main simple-big">
            Check
          </button>
        </form>
      )}

      {/* One map for every question, so it stays where it is from one to the next. */}
      {shown !== 'place' && layout && <PlaceMap layout={layout} onTap={tap} />}
    </div>
  )
}
