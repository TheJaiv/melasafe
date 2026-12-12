// B36: the map's buildings around the Pushkar and Kashi demos, baked once from OpenFreeMap's tiles (OpenStreetMap
// data) so the demos block walking through houses and shops like a user's own place does (B30), and never depend on
// live tiles: the same seed always gives the same numbers. They are merged at run time with `withBuildings`, as map
// buildings are, so the drawn layout, the editor and the plan link stay as they were.
import { withBuildings } from '../app/tileBuildings'
import type { LatLng, Layout, Vec2 } from '../shared/types'
import kashi from './kashi.buildings.json'
import pushkar from './pushkar.buildings.json'

interface Baked {
  origin: LatLng
  buildings: Vec2[][]
}

const BAKED: Baked[] = [pushkar as Baked, kashi as Baked]

/** The baked building outlines for a demo whose layout has this origin, or null for any other place. */
export function bakedBuildings(origin: LatLng): Vec2[][] | null {
  return BAKED.find((b) => b.origin.lat === origin.lat && b.origin.lng === origin.lng)?.buildings ?? null
}

/** The layout a demo runs on: its drawn layout plus its baked buildings (unchanged for a place with none). */
export function demoLayout(layout: Layout): Layout {
  const baked = bakedBuildings(layout.origin)
  return baked ? withBuildings(layout, baked) : layout
}
