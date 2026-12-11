// The one-click demo venue (pure parts, tested).
import { exampleTemple } from '../shared/examples'
import type { Layout, RoadNetwork } from '../shared/types'

/** Cached OpenStreetMap roads for the example (written by task A06), if that file exists. */
export const EXAMPLE_ROADS_URL = '/venues/example.roads.json'

/** A usable road network, or null. Dev servers answer a missing file with the HTML page, so check the shape. */
export function parseRoads(data: unknown): RoadNetwork | null {
  const r = data as Partial<RoadNetwork> | null
  if (!r || !Array.isArray(r.nodes) || !Array.isArray(r.segments) || r.segments.length === 0) return null
  const okSeg = r.segments.every(
    (s) => s && typeof s.id === 'string' && typeof s.from === 'string' && typeof s.to === 'string' && Array.isArray(s.points),
  )
  const okNode = r.nodes.every((n) => n && typeof n.id === 'string' && n.p && typeof n.p.x === 'number')
  return okSeg && okNode ? (r as RoadNetwork) : null
}

export function exampleWithRoads(roads: RoadNetwork | null): Layout {
  return roads ? { ...exampleTemple, roads } : exampleTemple
}

export async function fetchExampleRoads(timeoutMs = 3000): Promise<RoadNetwork | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(EXAMPLE_ROADS_URL, { signal: ctrl.signal })
    if (!res.ok) return null
    return parseRoads(await res.json())
  } catch {
    return null // missing, not JSON, slow or offline: use the built-in roads
  } finally {
    clearTimeout(timer)
  }
}
