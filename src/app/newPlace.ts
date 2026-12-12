import { pushkarTemple } from '../shared/examples'
import type { LatLng, Layout, Scenario } from '../shared/types'

// What happens to the drawing when a place is searched, and what must be drawn before a run means anything (B25).

/** A pick this close to the drawing is the same place: keep the shapes and move the map under them. */
const SAME_PLACE_M = 150
const HALF_WALK_M = 150

const metresBetween = (a: LatLng, b: LatLng) =>
  Math.hypot((a.lat - b.lat) * 111_320, (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180))

/** The layout after picking `place`: the same drawing if it is the same place, otherwise an empty one there. */
export function placeAt(current: Layout, place: { name: string; lat: number; lng: number }): Layout {
  const origin = { lat: place.lat, lng: place.lng }
  if (metresBetween(current.origin, origin) <= SAME_PLACE_M) return { ...current, origin }
  return {
    version: 1,
    name: place.name.split(',')[0].trim() || 'Your place',
    origin,
    walkArea: { min: { x: -HALF_WALK_M, y: -HALF_WALK_M }, max: { x: HALF_WALK_M, y: HALF_WALK_M } },
    elements: [],
    roads: { nodes: [], segments: [] },
  }
}

/** True while the drawing is still the Pushkar example as shipped (drop-off points move when real roads load). */
export function isExample(layout: Layout): boolean {
  const shapes = (l: Layout) => JSON.stringify(l.elements.filter((e) => e.kind !== 'dropoff').map((e) => [e.id, e.points]))
  return shapes(layout) === shapes(pushkarTemple)
}

/** The names of the drawing tools still needed before a run can say anything. Empty when the run can go ahead. */
export function missingToRun(layout: Layout, scenario: Scenario): string[] {
  const has = (kind: string) => layout.elements.some((e) => e.kind === kind)
  const missing: string[] = []
  if (!has('target')) missing.push('Where people go')
  if (scenario.mode !== 'exit-all' && scenario.walkers > 0 && !has('spawn')) missing.push('Where people come from')
  return missing
}
