import { useEffect, useRef, useState, type FormEvent } from 'react'
import { findPlaces, photonUrl, rankPhoton, type Search } from './fuzzyPlaces'
import { createThrottle, nominatimUrl, parseNominatim, type Place } from './mapHelpers'
import { areaName, areaUrl, locationProblem, MAX_ERROR_M, ROUGH } from './myLocation'

// One shared throttle: Nominatim allows at most 1 request a second.
const nextSlot = createThrottle(1000)

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'locating' }
  | ({ kind: 'results' } & Search)
  | { kind: 'error'; message: string }

/** Each request has its own time limit, so one slow service never uses up the time of the next. */
async function getJson(url: string, signal: AbortSignal, limitMs: number): Promise<unknown> {
  const ctrl = new AbortController()
  const stop = () => ctrl.abort()
  if (signal.aborted) stop()
  signal.addEventListener('abort', stop)
  const timer = setTimeout(stop, limitMs)
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
  }
}

async function nominatim(url: string, signal: AbortSignal, limitMs: number): Promise<unknown> {
  const wait = nextSlot()
  if (wait) await new Promise((r) => setTimeout(r, wait))
  return getJson(url, signal, limitMs)
}
const exact = async (q: string, signal: AbortSignal) => parseNominatim(await nominatim(nominatimUrl(q), signal, 9000))
const fuzzy = async (q: string, signal: AbortSignal) => rankPhoton(await getJson(photonUrl(q), signal, 5000), q)

/** Search box for the venue (OpenStreetMap: Nominatim, then Photon for misspelt names). Searches on submit, not while typing. */
export function PlaceSearch({ onPick }: { onPick: (place: Place) => void }) {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [picked, setPicked] = useState<string | null>(null)
  const current = useRef<AbortController | null>(null)
  // A position can take seconds: the drawing may have changed by then, or this page may be gone.
  const latestPick = useRef(onPick)
  useEffect(() => {
    latestPick.current = onPick
  })
  useEffect(() => () => current.current?.abort(), [])

  function begin(kind: 'loading' | 'locating'): AbortController {
    current.current?.abort()
    const ctrl = new AbortController()
    current.current = ctrl
    setState({ kind })
    return ctrl
  }

  function choose(place: Place) {
    setPicked(place.name)
    setState({ kind: 'idle' })
    latestPick.current(place)
  }

  function locate() {
    const ctrl = begin('locating')
    const fail = (message: string) => {
      if (!ctrl.signal.aborted) setState({ kind: 'error', message })
    }
    if (!navigator.geolocation) return fail(locationProblem(0))
    navigator.geolocation.getCurrentPosition(
      async ({ coords: { latitude: lat, longitude: lng, accuracy } }) => {
        if (accuracy > MAX_ERROR_M) return fail(ROUGH)
        // The map opens even when the name cannot be looked up.
        const name = areaName(await nominatim(areaUrl(lat, lng), ctrl.signal, 4000).catch(() => null))
        if (!ctrl.signal.aborted) choose({ name, lat, lng })
      },
      (e) => fail(locationProblem(e.code)),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    )
  }

  async function search(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    const ctrl = begin('loading')
    try {
      const found = await findPlaces(q, (text) => exact(text, ctrl.signal), (text) => fuzzy(text, ctrl.signal))
      if (current.current === ctrl) setState({ kind: 'results', ...found })
    } catch {
      if (current.current === ctrl) {
        setState({ kind: 'error', message: 'Place search is not answering right now. Try again, or use the example venue.' })
      }
    }
  }

  return (
    <div className="place-search">
      <form onSubmit={search} role="search">
        <label htmlFor="place-q" className="visually-hidden">
          Venue name or address
        </label>
        <input
          id="place-q"
          type="search"
          value={query}
          placeholder="Place or address"
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" disabled={state.kind === 'loading'}>
          {state.kind === 'loading' ? 'Searching' : 'Search'}
        </button>
      </form>
      <button type="button" className="place-here" disabled={state.kind === 'locating'} onClick={locate}>
        {state.kind === 'locating' ? 'Finding where you are' : 'Use my location'}
      </button>
      {state.kind === 'error' && <p className="muted">{state.message}</p>}
      {state.kind === 'results' && state.places.length === 0 && <p className="muted">No places found. Use the name and the city, for example Rajputana Hostel Varanasi.</p>}
      {state.kind === 'results' && state.close && <p className="muted">Did you mean one of these?</p>}
      {state.kind === 'results' && state.places.length > 0 && state.instead && (
        <p className="muted">Nothing found for all of that. These are for “{state.instead}”:</p>
      )}
      {state.kind === 'results' && state.places.length > 0 && (
        <ul className="place-results">
          {state.places.map((p) => (
            <li key={`${p.lat},${p.lng},${p.name}`}>
              <button type="button" onClick={() => choose(p)}>
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {picked && state.kind === 'idle' && <p className="muted">Venue: {picked}</p>}
      <p className="muted small">Search by OpenStreetMap Nominatim and Photon.</p>
    </div>
  )
}
