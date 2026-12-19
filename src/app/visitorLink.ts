// A43: the link for the people who come (/go#v=...). Much smaller than the organiser's plan link: the places a visitor needs and when
// it is crowded; no walls, roads or fixes, and never a photo. The hash never reaches the server (unless a short link is made, shortLink.ts). The visitor page loads this file on a
// cheap phone, so it must not import the simulator; making the payload is visitorPayload.ts.
import { toLatLng } from '../shared/geo'
import type { LatLng, Vec2 } from '../shared/types'
import type { AlertCard } from '../sim/alerts'
import type { VisitorPlace, VisitorSummary } from '../sim/visitor'
import { packJson, unpackJson } from './planLink'

/** Points are whole metres from `origin`; times are minutes from `start`. */
export interface VisitorPayload extends VisitorSummary {
  v: 1
  kind: 'visitor'
  /** The event's name, and the place's. */
  event: string
  place: string
  /** "2026-12-31" */
  date?: string
  /** "19:00", 24-hour. `clockAt(start, minutes)` of scenario.ts (not plan.ts) gives "7:40 PM". */
  start: string
  origin: LatLng
  /** The outline of where people go; more than one when the place has parts. */
  spot: Vec2[][]
  /** Where people on foot come from: a lane, a bus stop. The ways in to the place are `waysIn`. */
  from: VisitorPlace[]
  dropoffs: VisitorPlace[]
  /** Gates people can leave by; a gate for both is also in `waysIn`. */
  exits: VisitorPlace[]
  helpline?: string
  /** What the volunteers wear. */
  wear?: string
  /** The alerts the organiser can send (A44), and the event they are sent to (C25). Absent in older links. */
  alerts?: AlertCard[]
  live?: string
}

export const VISITOR_PATH = '/go'

export const encodeVisitor = (payload: VisitorPayload): Promise<string> => packJson(payload)

/** The payload back, or null for a broken link or another kind of link: the page then says to ask for a new one. */
export async function decodeVisitor(code: string): Promise<VisitorPayload | null> {
  const json = await unpackJson(code)
  return isVisitor(json) ? json : null
}

/** The full link: `${origin}/go#v=<code>`. */
export async function visitorLink(origin: string, payload: VisitorPayload): Promise<string> {
  return `${origin}${VISITOR_PATH}#v=${await encodeVisitor(payload)}`
}

/** The code from a location hash ("#v=..."), or null. */
export const visitorCode = (hash: string): string | null => /^#v=([A-Za-z0-9_-]+)$/.exec(hash)?.[1] ?? null

/** Where a point of the payload is on the earth, to about 10 cm, for a Directions link. */
export function visitorLatLng(payload: Pick<VisitorPayload, 'origin'>, at: Vec2): LatLng {
  const { lat, lng } = toLatLng(at, payload.origin)
  const round = (v: number) => Math.round(v * 1e6) / 1e6
  return { lat: round(lat), lng: round(lng) }
}

// The link comes from anywhere, so every field the page reads is checked: a bad one is a broken link, not a crash.
type Check = (v: unknown) => boolean
const num: Check = (v) => typeof v === 'number' && Number.isFinite(v)
const text: Check = (v) => typeof v === 'string'
const optional = (check: Check): Check => (v) => v === undefined || check(v)
const listOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check)
const shape = (fields: Record<string, Check>): Check => (v) =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.entries(fields).every(([k, check]) => check((v as Record<string, unknown>)[k]))

const point = shape({ x: num, y: num })
const spanFields = { fromMin: num, toMin: num }
const placeFields = { name: text, at: point }
const matches = (re: RegExp): Check => (v) => typeof v === 'string' && re.test(v)
const isCard = shape({
  id: matches(/^[a-z0-9-]{1,24}$/),
  name: text,
  at: point,
  busy: optional(shape(spanFields)),
  comeAfterMin: optional(num),
  use: optional(text),
  hold: optional(text),
  leave: optional(text),
  check: matches(/^(ok|noGain|newCrush|notChecked)$/),
  crush: optional((v) => Array.isArray(v) && v.length === 2 && v.every(num)),
  newAt: optional(text),
})
const isPayload = shape({
  v: (v) => v === 1,
  kind: (v) => v === 'visitor',
  event: text,
  place: text,
  date: optional(text),
  start: (v) => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v),
  origin: shape({ lat: num, lng: num }),
  spot: listOf(listOf(point)),
  from: listOf(shape(placeFields)),
  dropoffs: listOf(shape(placeFields)),
  exits: listOf(shape(placeFields)),
  helpline: optional(text),
  wear: optional(text),
  endMin: num,
  levels: listOf((v) => v === 0 || v === 1 || v === 2),
  busy: optional(shape({ ...spanFields, crush: (v) => typeof v === 'boolean' })),
  quiet: listOf(shape(spanFields)),
  fullAtMin: optional(num),
  waysIn: listOf(shape({ ...placeFields, share: optional(num), busiest: optional(shape(spanFields)) })),
  parking: listOf(shape({ ...placeFields, capacity: num, fullAtMin: optional(num) })),
  carsWithoutSpace: num,
  posts: listOf(shape({ ...placeFields, id: text, duty: text })),
  postsTime: optional(shape(spanFields)),
  meetAt: optional(text),
  alerts: optional(listOf(isCard)),
  live: optional(matches(/^[A-Za-z0-9_-]{16}$/)),
})
const isVisitor = (v: unknown): v is VisitorPayload => isPayload(v)
