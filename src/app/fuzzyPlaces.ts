// Place search that forgives spelling: "Bramha Tempel Pushkr" finds the Brahma Temple in Pushkar (pure, tested). Photon searches the
// same OpenStreetMap data as Nominatim and allows typos, but its order is loose, so its answers are ranked again here by how well
// every typed word fits, the city too, and poor guesses are left out.
import { type Place, searchTries } from './mapHelpers'

const SHOWN = 5
/** The typed words must fit this well on average: under it, "Lalbagcha Raja" would offer a garden in Rajasthan. */
const MIN_FIT = 0.7

/** Photon search URL, inside a box round India. Free, no key; one request per search, never while typing. */
export function photonUrl(query: string): string {
  return `https://photon.komoot.io/api/?${new URLSearchParams({ q: query, limit: '15', lang: 'en', bbox: '68,6,98,37' })}`
}

/** Two names for one thing, which no count of wrong letters would match. */
const SAME: Record<string, string> = { mandir: 'temple', bangalore: 'bengaluru', bombay: 'mumbai', calcutta: 'kolkata', madras: 'chennai', banaras: 'varanasi', benares: 'varanasi' }
const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => SAME[w] ?? w)

/** 1 for the same word, less for each wrong, missing, extra or swapped letter. */
export function wordFit(a: string, b: string): number {
  if (a === b) return 1
  let before: number[] = []
  let last = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1)
    }
    before = last
    last = row
  }
  return 1 - last[b.length] / Math.max(a.length, b.length)
}

const bestFit = (word: string, among: string[]) => Math.max(0, ...among.map((w) => wordFit(word, w)))

type Found = { properties?: Record<string, unknown>; geometry?: { coordinates?: unknown } } | null

/** Photon's answer as places in India, best fit to what was typed first. */
export function rankPhoton(data: unknown, query: string): Place[] {
  const rows = (data as { features?: unknown } | null)?.features
  const typed = wordsOf(query)
  if (!Array.isArray(rows) || typed.length === 0) return []
  const ranked = (rows as Found[]).flatMap((row) => {
    const p = row?.properties ?? {}
    const at = row?.geometry?.coordinates
    const [lng, lat] = Array.isArray(at) ? (at as unknown[]).map(Number) : []
    if (typeof p.name !== 'string' || p.countrycode !== 'IN' || !Number.isFinite(lat) || !Number.isFinite(lng)) return []
    const around = [p.district, p.city, p.county, p.state].filter((v): v is string => typeof v === 'string')
    const name = wordsOf(p.name)
    const where = wordsOf(around.join(' '))
    const fit = typed.reduce((sum, w) => sum + Math.max(bestFit(w, name), bestFit(w, where)), 0) / typed.length
    // Between places that fit alike: the one in the town typed, then the one whose name says no more than was typed, and a stop or
    // a road named after the place comes after the place.
    const inTown = typed.some((w) => bestFit(w, where) >= 0.8) ? 0.05 : 0
    const extra = 0.02 * name.filter((w) => bestFit(w, typed) < 0.6).length
    const way = ['highway', 'railway', 'public_transport'].includes(String(p.osm_key)) ? 0.05 : 0
    return [{ fit, order: fit + inTown - extra - way, place: { name: [...new Set([p.name, ...around])].join(', '), lat, lng } }]
  })
  const seen = new Set<string>()
  return ranked
    .filter((r) => r.fit >= MIN_FIT)
    .sort((a, b) => b.order - a.order)
    .map((r) => r.place)
    .filter((p) => !seen.has(p.name) && seen.add(p.name))
    .slice(0, SHOWN)
}

export interface Search {
  places: Place[]
  /** Nothing has the spelling typed; these are the nearest. */
  close?: true
  /** Nothing was found for what was typed, so these are for this shorter text. */
  instead?: string
}

/** What was typed, then the nearest spellings, then without the last word (B39). The spelling search also stands in when the first
 * one is down; only when neither can answer does this throw. */
export async function findPlaces(query: string, exact: (q: string) => Promise<Place[]>, fuzzy: (q: string) => Promise<Place[]>): Promise<Search> {
  const [typed, shorter] = searchTries(query)
  let down: { error: unknown } | null = null
  const found = await exact(typed).catch((error: unknown) => {
    down = { error }
    return []
  })
  if (found.length > 0) return { places: found }
  const near = await fuzzy(typed).catch(() => [])
  if (near.length > 0) return { places: near, close: true }
  if (down) throw (down as { error: unknown }).error
  const places = shorter ? await exact(shorter) : []
  return places.length > 0 ? { places, instead: shorter } : { places }
}
