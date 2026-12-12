import { useCallback, useEffect, useRef, useState } from 'react'
import type { LatLng, Vec2 } from '../shared/types'
import type { Editor } from './editor/useEditor'
import type { Paths } from './entrances'
import { fetchTileMap, ROAD_RADIUS_M, withRoads } from './tileRoads'

export type TileRoadsState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; segments: number; km: number }
  | { kind: 'error' }

/** The map's buildings for one place (B30), and its paths and open ground (A38), in that place's local metres. */
export type TileBuildings = { origin: LatLng; buildings: Vec2[][] } & Paths

/** Roads (B20) and buildings (B30) for a searched place, from the map's own tiles. A later pick cancels an earlier one. */
export function useTileRoads(editor: Editor) {
  const [state, setState] = useState<TileRoadsState>({ kind: 'idle' })
  const [buildings, setBuildings] = useState<TileBuildings | null>(null)
  const editorRef = useRef(editor)
  editorRef.current = editor
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])

  const load = useCallback(async (origin: LatLng) => {
    current.current?.abort()
    const ctrl = new AbortController()
    current.current = ctrl
    setState({ kind: 'loading' })
    const timer = setTimeout(() => ctrl.abort(), 20_000)
    try {
      const { roads, ...found } = await fetchTileMap(origin, ROAD_RADIUS_M, ctrl.signal)
      if (current.current !== ctrl) return
      const layout = editorRef.current.layout
      // The place may have changed while the tiles loaded: only lay these roads where they belong.
      if (layout.origin.lat !== origin.lat || layout.origin.lng !== origin.lng) return
      editorRef.current.replaceLayout(withRoads(layout, roads))
      setBuildings({ origin, ...found })
      const m = roads.segments.reduce((s, g) => s + g.points.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - g.points[i].x, p.y - g.points[i].y), 0), 0)
      setState({ kind: 'done', segments: roads.segments.length, km: Math.round(m / 100) / 10 })
    } catch {
      if (current.current === ctrl) setState({ kind: 'error' })
    } finally {
      clearTimeout(timer)
    }
  }, [])

  return { state, load, buildings, setBuildings }
}

export function tileRoadsLine(s: TileRoadsState): string | null {
  if (s.kind === 'loading') return 'Loading the roads around this place from the map…'
  if (s.kind === 'done')
    return s.segments
      ? `Roads: ${s.km} km within ${ROAD_RADIUS_M / 1000} km, from the map (OpenStreetMap). Add any it misses with Road inside.`
      : 'The map has no roads within 1.2 km of this place. Draw them with Road inside.'
  if (s.kind === 'error') return 'The roads could not be loaded from the map. Draw the ones cars use with Road inside, or try again.'
  return null
}
