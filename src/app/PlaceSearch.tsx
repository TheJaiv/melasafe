import { useRef, useState, type FormEvent } from 'react'
import { createThrottle, nominatimUrl, parseNominatim, type Place } from './mapHelpers'

// One shared throttle: Nominatim allows at most 1 request a second.
const nextSlot = createThrottle(1000)

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'results'; places: Place[] }
  | { kind: 'error'; message: string }

/** Search box for the venue (OpenStreetMap Nominatim). Searches on submit, not while typing. */
export function PlaceSearch({ onPick }: { onPick: (place: Place) => void }) {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [picked, setPicked] = useState<string | null>(null)
  const current = useRef<AbortController | null>(null)

  async function search(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    current.current?.abort()
    const ctrl = new AbortController()
    current.current = ctrl
    setState({ kind: 'loading' })
    const timeout = setTimeout(() => ctrl.abort(), 10_000)
    try {
      const wait = nextSlot()
      if (wait) await new Promise((r) => setTimeout(r, wait))
      const res = await fetch(nominatimUrl(q), { signal: ctrl.signal, headers: { Accept: 'application/json' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const places = parseNominatim(await res.json())
      if (current.current === ctrl) setState({ kind: 'results', places })
    } catch {
      if (current.current === ctrl) {
        setState({ kind: 'error', message: 'Place search is not answering right now. Try again, or use the example venue.' })
      }
    } finally {
      clearTimeout(timeout)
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
          placeholder="Temple, ground or address"
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" disabled={state.kind === 'loading'}>
          {state.kind === 'loading' ? 'Searching' : 'Search'}
        </button>
      </form>
      {state.kind === 'error' && <p className="muted">{state.message}</p>}
      {state.kind === 'results' && state.places.length === 0 && <p className="muted">No places found. Try a shorter name or add the city.</p>}
      {state.kind === 'results' && state.places.length > 0 && (
        <ul className="place-results">
          {state.places.map((p) => (
            <li key={`${p.lat},${p.lng},${p.name}`}>
              <button
                type="button"
                onClick={() => {
                  setPicked(p.name)
                  setState({ kind: 'idle' })
                  onPick(p)
                }}
              >
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {picked && state.kind === 'idle' && <p className="muted">Venue: {picked}</p>}
      <p className="muted small">Search by OpenStreetMap Nominatim. The dashed box is the 300 × 300 m area we simulate.</p>
    </div>
  )
}
