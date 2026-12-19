// B24: the plan as a link (/plan#p=...), so the officer opens the organiser's plan and can run it again. Pure apart from
// CompressionStream, which browsers and Node 18+ both have. The hash never reaches the server; a short link (shortLink.ts, C26) is the
// one case where a copy is kept there, and only when it is made.
import type { Layout, Scenario } from '../shared/types'
import { shortIdFromHash } from './shortLink'

/** Where the roads come from when the link is opened: a demo's own roads by id, or the map tiles around the origin. */
export type RoadsFrom = { demo: string } | 'tiles'

export interface PlanPayload {
  v: 1
  /** The layout without its roads (they are large, and reload on open). Never a photo or map picture. */
  layout: Omit<Layout, 'roads'>
  scenario: Scenario
  roads: RoadsFrom
  /** The event date typed in the print pack, "2026-12-31". */
  date?: string
  /** Shown as a plan, without the real map. */
  planView?: boolean
  /** The event crowd alerts are sent to (C25), so another device uses the same one. Never its key. */
  live?: string
}

/** A QR code on paper stays easy to scan up to about this many characters. Longer links print as text only. */
export const QR_MAX_CHARS = 1800

const b64url = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const fromB64url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}

/** Only what the link needs: the layout without roads, rounded to 10 cm, and the scenario. */
export function planPayload(layout: Layout, scenario: Scenario, roads: RoadsFrom, extra: { date?: string; planView?: boolean; live?: string | null } = {}): PlanPayload {
  const { roads: _roads, ...rest } = layout
  const round = (v: number) => Math.round(v * 10) / 10
  const elements = rest.elements.map((e) => ({ ...e, points: e.points.map((p) => ({ x: round(p.x), y: round(p.y) })) }))
  return {
    v: 1,
    layout: { ...rest, elements },
    scenario,
    roads,
    ...(extra.date ? { date: extra.date } : {}),
    ...(extra.planView ? { planView: true } : {}),
    ...(extra.live ? { live: extra.live } : {}),
  }
}

/** Any JSON as text for a link: "deflate-raw" then base64url. */
export async function packJson(data: unknown): Promise<string> {
  return b64url(await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate-raw')))
}

/** What packJson was given, or null when the text is cut short or is something else. */
export async function unpackJson(code: string): Promise<unknown> {
  try {
    return JSON.parse(new TextDecoder().decode(await pipe(fromB64url(code), new DecompressionStream('deflate-raw'))))
  } catch {
    return null
  }
}

export const encodePlan = (payload: PlanPayload): Promise<string> => packJson(payload)

/** The payload back from encodePlan's text, or null when it is not a plan link. */
export async function decodePlan(code: string): Promise<PlanPayload | null> {
  const json = await unpackJson(code)
  return isPayload(json) ? json : null
}

function isPayload(p: unknown): p is PlanPayload {
  const o = p as Partial<PlanPayload> | null
  return (
    !!o &&
    o.v === 1 &&
    !!o.layout &&
    Array.isArray(o.layout.elements) &&
    !!o.layout.origin &&
    !!o.layout.walkArea &&
    !!o.scenario &&
    typeof o.scenario.walkers === 'number' &&
    (o.roads === 'tiles' || (typeof o.roads === 'object' && typeof o.roads?.demo === 'string'))
  )
}

/** The full link: `${origin}/plan#p=<code>`. */
export async function planLink(origin: string, payload: PlanPayload): Promise<string> {
  return `${origin}/plan#p=${await encodePlan(payload)}`
}

/** The code from a location hash ("#p=..."), or null. */
export function codeFromHash(hash: string): string | null {
  const m = /^#p=([A-Za-z0-9_-]+)(?:&day)?$/.exec(hash)
  return m ? m[1] : null
}

/** B44: the plan link that opens on the day page, printed as a QR code on each volunteer card. */
export const dayLink = (link: string): string => `${link}&day`

/** Does this hash ask for the day page (B44)? */
export const opensDay = (hash: string): boolean => (codeFromHash(hash) !== null || shortIdFromHash(hash) !== null) && hash.endsWith('&day')
/** Where a plan link that opens the day page lands: the results' day page, on the volunteers list. */
export const VOLUNTEERS_HASH = '#volunteers'

/** A plan file (.json) is the same payload, for links too long for a QR code. */
export function parsePlanFile(text: string): PlanPayload | null {
  try {
    const json = JSON.parse(text)
    return isPayload(json) ? json : null
  } catch {
    return null
  }
}
