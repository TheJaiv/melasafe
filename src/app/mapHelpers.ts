// Pure helpers for the map and place search (no maplibre import, so they run in Node tests).
import { toLatLng } from '../shared/geo'
import type { Box, LatLng } from '../shared/types'

export type Place = LatLng & { name: string }

export type PolygonFeature = {
  type: 'Feature'
  properties: Record<string, never>
  geometry: { type: 'Polygon'; coordinates: [number, number][][] }
}

/** The walk area box as a GeoJSON polygon, corners in [lng, lat]. */
export function walkAreaFeature(origin: LatLng, walkArea: Box): PolygonFeature {
  const { min, max } = walkArea
  const corners = [
    { x: min.x, y: min.y },
    { x: max.x, y: min.y },
    { x: max.x, y: max.y },
    { x: min.x, y: max.y },
  ].map((v) => {
    const p = toLatLng(v, origin)
    return [p.lng, p.lat] as [number, number]
  })
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...corners, corners[0]]] } }
}

/** Nominatim search URL. Their usage policy allows at most 1 request a second and no search-as-you-type. */
/** What to search for, in order: what was typed, then without its last word when nothing is found (B39): "Rajputana hostel gate" is
 * not on the map, "Rajputana hostel" is. One word has no second try. */
export function searchTries(query: string): string[] {
  const words = query.trim().split(/[\s,]+/).filter(Boolean)
  return words.length > 1 ? [query.trim(), words.slice(0, -1).join(' ')] : [query.trim()]
}

export function nominatimUrl(query: string): string {
  const params = new URLSearchParams({ format: 'json', limit: '5', q: query })
  return `https://nominatim.openstreetmap.org/search?${params}`
}

/** Nominatim returns lat and lon as strings; keep only rows with real numbers. */
export function parseNominatim(data: unknown): Place[] {
  if (!Array.isArray(data)) return []
  const places: Place[] = []
  const seen = new Set<string>()
  for (const row of data) {
    if (!row || typeof row !== 'object') continue
    const r = row as { display_name?: unknown; lat?: unknown; lon?: unknown }
    const lat = parseFloat(String(r.lat))
    const lng = parseFloat(String(r.lon))
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    const name = typeof r.display_name === 'string' ? r.display_name : `${lat}, ${lng}`
    if (seen.has(name)) continue // Nominatim often lists a temple twice (building and area)
    seen.add(name)
    places.push({ name, lat, lng })
  }
  return places
}

/** Returns a function giving how many ms to wait before the next request, and books that slot. */
export function createThrottle(gapMs: number, now: () => number = Date.now): () => number {
  let next = 0
  return () => {
    const t = now()
    const wait = Math.max(0, next - t)
    next = t + wait + gapMs
    return wait
  }
}
