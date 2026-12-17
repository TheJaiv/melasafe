// B53: the live-alert event of a place (C25), the key that may send to it, and what visitors are told. All of it is kept in this
// browser. The event id is public and travels in links; the key is the right to send, so it leaves only in the private sending link.
import type { Layout } from '../shared/types'
import { encodeVisitor, type VisitorPayload } from './visitorLink'
import type { VisitorFields } from './VisitorShare'

export const LIVE_STORE = 'melasafe.live'
/** The sending page (/go) is task D10. Until it is on the site, the organiser sends each alert on WhatsApp from the On the day page. */
export const SENDING_PAGE = false
const EVENT_ID = /^[A-Za-z0-9_-]{16}$/
const KEY = /^[A-Za-z0-9_-]{43}$/

/** What the organiser typed for visitors, so the alert messages link to the same visitor page as the poster. */
export type Told = VisitorFields & { date: string }

interface Saved {
  events: Record<string, string>
  keys: Record<string, string>
  told: Record<string, Told>
}

type Store = Pick<Storage, 'getItem' | 'setItem'>

function browserStore(): Store | null {
  try {
    return localStorage
  } catch {
    return null
  }
}

// Used when the browser blocks storage: without it, every look would make a new event.
let memory: Saved = { events: {}, keys: {}, told: {} }
const listeners = new Set<() => void>()

function read(store: Store | null): Saved {
  try {
    if (!store) return memory
    const s = JSON.parse(store.getItem(LIVE_STORE) ?? '{}') as Partial<Saved>
    return { events: { ...s.events }, keys: { ...s.keys }, told: { ...s.told } }
  } catch {
    return memory
  }
}

function write(store: Store | null, saved: Saved) {
  memory = saved
  try {
    store?.setItem(LIVE_STORE, JSON.stringify(saved))
  } catch {
    // storage blocked: the copy in memory serves until the page closes
  }
  for (const l of listeners) l()
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** One event per place: a redrawn gate or a new run keeps it, so links already sent out still get the alerts. */
export const placeKey = (layout: Pick<Layout, 'name' | 'origin'>): string => `${layout.origin.lat.toFixed(5)},${layout.origin.lng.toFixed(5)},${layout.name}`

export const eventFor = (layout: Pick<Layout, 'name' | 'origin'>, store = browserStore()): string | null => read(store).events[placeKey(layout)] ?? null

export const keyFor = (event: string, store = browserStore()): string | null => read(store).keys[event] ?? null

/** The event a plan link carries becomes this place's event here too. */
export function rememberEvent(layout: Pick<Layout, 'name' | 'origin'>, event: unknown, store = browserStore()) {
  if (typeof event !== 'string' || !EVENT_ID.test(event)) return
  const saved = read(store)
  write(store, { ...saved, events: { ...saved.events, [placeKey(layout)]: event } })
}

export const toldFor = (layout: Pick<Layout, 'name' | 'origin'>, store = browserStore()): Told | null => read(store).told[placeKey(layout)] ?? null

export function saveTold(layout: Pick<Layout, 'name' | 'origin'>, told: Told, store = browserStore()) {
  const saved = read(store)
  if (JSON.stringify(saved.told[placeKey(layout)]) === JSON.stringify(told)) return
  write(store, { ...saved, told: { ...saved.told, [placeKey(layout)]: told } })
}

/** `off` is the server saying live alerts are not set up (503); `failed` is no answer, worth another try later. */
export type Live = { state: 'on'; event: string; key: string | null } | { state: 'off' } | { state: 'failed' }

const pending = new Map<string, Promise<Live>>()

async function create(layout: Pick<Layout, 'name' | 'origin'>, fetcher: typeof fetch, store: Store | null): Promise<Live> {
  try {
    const res = await fetcher('/api/alert', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'create' }) })
    if (res.status === 503) return { state: 'off' }
    if (!res.ok) return { state: 'failed' }
    const { event, key } = (await res.json()) as { event?: unknown; key?: unknown }
    if (typeof event !== 'string' || !EVENT_ID.test(event) || typeof key !== 'string' || !KEY.test(key)) return { state: 'failed' }
    const saved = read(store)
    write(store, { ...saved, events: { ...saved.events, [placeKey(layout)]: event }, keys: { ...saved.keys, [event]: key } })
    return { state: 'on', event, key }
  } catch {
    return { state: 'failed' }
  }
}

/** This place's event: the saved one, or a new one made once however many parts of the page ask. */
export function ensureEvent(layout: Pick<Layout, 'name' | 'origin'>, fetcher: typeof fetch = (...a) => fetch(...a), store = browserStore()): Promise<Live> {
  const event = eventFor(layout, store)
  if (event) return Promise.resolve({ state: 'on', event, key: keyFor(event, store) })
  const place = placeKey(layout)
  let made = pending.get(place)
  if (!made) {
    made = create(layout, fetcher, store).finally(() => pending.delete(place))
    pending.set(place, made)
  }
  return made
}

/** The organiser's private link to the sending page: the visitor page's contents and the key. Never printed, never a QR code. */
export const sendingLink = async (origin: string, payload: VisitorPayload, key: string): Promise<string> =>
  `${origin}/go#v=${await encodeVisitor(payload)}&k=${key}`
