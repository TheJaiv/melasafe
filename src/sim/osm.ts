import { toLocal } from '../shared/geo.ts'
import type { LatLng, RoadKind, RoadNetwork, RoadNode, RoadSegment, Vec2 } from '../shared/types'

// The real roads around a venue, from OpenStreetMap through the Overpass API.

// A public server that allows any project. overpass-api.de discourages use by
// apps, and refused ours (11 Dec).
const OVERPASS_URL = 'https://overpass.private.coffee/api/interpreter'
const TRIES = 3
const FIRST_WAIT_MS = 2000
const TIMEOUT_MS = 30_000

/** A road ending this close to the radius counts as leading out of the map. */
const EDGE_BAND_M = 30

/** `highway` values cars cannot drive on. The query skips them too. */
const NOT_FOR_CARS = ['footway', 'path', 'steps', 'pedestrian', 'cycleway', 'bridleway', 'corridor', 'construction', 'proposed']

const KINDS: Record<string, RoadKind> = {
  motorway: 'primary',
  trunk: 'primary',
  primary: 'primary',
  secondary: 'secondary',
  tertiary: 'tertiary',
  unclassified: 'residential',
  residential: 'residential',
  living_street: 'residential',
  service: 'service',
}

interface OsmNode { type: 'node'; id: number; lat: number; lon: number }
interface OsmWay { type: 'way'; id: number; nodes: number[]; tags?: Record<string, string> }

/** A point along a road. `isCut` = where the road crosses the radius. */
interface RoadPoint { id: string; p: Vec2; isCut?: boolean }

/** Roads within `radiusM` of `center`, in metres from `center`. Tries a few
 * times, then throws: callers should fall back to a cached network. */
export async function fetchRoads(center: LatLng, radiusM: number): Promise<RoadNetwork> {
  const area = `around:${radiusM},${center.lat},${center.lng}`
  const query = `[out:json][timeout:25];way(${area})["highway"]["highway"!~"^(${NOT_FOR_CARS.join('|')})$"];out body;>;out skel qt;`
  return parseOverpass(await askOverpass(query), center, radiusM)
}

async function askOverpass(query: string): Promise<unknown> {
  let problem = ''
  for (let attempt = 0; attempt < TRIES; attempt++) {
    if (attempt > 0) await new Promise((done) => setTimeout(done, FIRST_WAIT_MS * 2 ** (attempt - 1)))
    try {
      const reply = await fetch(OVERPASS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (reply.ok) return await reply.json()
      problem = `status ${reply.status}`
      // Busy (429, 5xx) is worth another try. A refused query is not.
      if (reply.status !== 429 && reply.status < 500) break
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error)
    }
  }
  throw new Error(`Could not load roads from Overpass: ${problem}`)
}

/** Turns an Overpass reply into a road network in metres from `origin`. With
 * `radiusM`, roads are cut at that distance and the cut ends get `edge: true`. */
export function parseOverpass(json: unknown, origin: LatLng, radiusM = Infinity): RoadNetwork {
  const { elements, remark, error } = (json ?? {}) as { elements?: (OsmNode | OsmWay)[]; remark?: string; error?: string }
  if (error) throw new Error(`Overpass: ${error}`)
  // Overpass reports a timeout as a normal reply with a remark and missing roads.
  if (remark?.includes('error')) throw new Error(`Overpass: ${remark}`)
  if (!Array.isArray(elements)) throw new Error('Overpass: the reply is not road data')

  const positions = new Map<number, Vec2>()
  for (const e of elements) if (e.type === 'node') positions.set(e.id, toLocal({ lat: e.lat, lng: e.lon }, origin))
  const ways = elements
    .filter((e): e is OsmWay => e.type === 'way' && isForCars(e.tags))
    .map((e) => ({ ...e, nodes: e.nodes.filter((id) => positions.has(id)) }))

  // A node used twice is where roads meet (or where one road meets itself).
  const used = new Set<number>()
  const shared = new Set<string>()
  for (const way of ways) {
    for (const id of way.nodes) {
      if (used.has(id)) shared.add(`n${id}`)
      used.add(id)
    }
  }

  const nodes = new Map<string, RoadNode>()
  const segments: RoadSegment[] = []
  const addNode = ({ id, p, isCut }: RoadPoint) => {
    const isEdge = isCut || Math.hypot(p.x, p.y) >= radiusM - EDGE_BAND_M
    nodes.set(id, { id, p: rounded(p), ...(isEdge && { edge: true }) })
  }

  for (const way of ways) {
    const tags = way.tags ?? {}
    const points = way.nodes.map((id): RoadPoint => ({ id: `n${id}`, p: positions.get(id)! }))
    if (tags.oneway === '-1') points.reverse()
    const road = { lanes: lanesOf(tags), oneway: isOneway(tags), kind: kindOf(tags), ...(tags.name && { name: tags.name }) }
    let part = 0
    for (const piece of insideRadius(points, radiusM, way.id)) {
      let start = 0
      for (let i = 1; i < piece.length; i++) {
        if (i < piece.length - 1 && !shared.has(piece[i].id)) continue
        addNode(piece[start])
        addNode(piece[i])
        segments.push({
          id: `w${way.id}-${part++}`,
          from: piece[start].id,
          to: piece[i].id,
          points: piece.slice(start, i + 1).map((point) => rounded(point.p)),
          ...road,
        })
        start = i
      }
    }
  }
  return { nodes: [...nodes.values()], segments }
}

/** The stretches of a road inside the radius, each cut where it crosses it. */
function insideRadius(points: RoadPoint[], radiusM: number, wayId: number): RoadPoint[][] {
  const isInside = ({ p }: RoadPoint) => Math.hypot(p.x, p.y) <= radiusM
  const cutBetween = (inside: RoadPoint, outside: RoadPoint, i: number): RoadPoint => ({
    id: `c${wayId}-${i}`,
    p: crossing(inside.p, outside.p, radiusM),
    isCut: true,
  })
  const pieces: RoadPoint[][] = []
  let piece: RoadPoint[] = []
  points.forEach((point, i) => {
    const previous = points[i - 1]
    if (isInside(point)) {
      if (previous && !isInside(previous)) piece = [cutBetween(point, previous, i)]
      piece.push(point)
    } else if (previous && isInside(previous)) {
      pieces.push([...piece, cutBetween(previous, point, i)])
      piece = []
    }
  })
  if (piece.length > 0) pieces.push(piece)
  return pieces
}

/** Where the line from `a` (inside) to `b` (outside) crosses the circle. */
function crossing(a: Vec2, b: Vec2, radius: number): Vec2 {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSq = dx * dx + dy * dy
  const along = a.x * dx + a.y * dy
  const t = (-along + Math.sqrt(along * along - lengthSq * (a.x * a.x + a.y * a.y - radius * radius))) / lengthSq
  return { x: a.x + dx * t, y: a.y + dy * t }
}

function isForCars(tags: Record<string, string> = {}): boolean {
  return !NOT_FOR_CARS.includes(tags.highway) && tags.area !== 'yes' && tags.access !== 'no' && tags.motor_vehicle !== 'no'
}

function kindOf(tags: Record<string, string>): RoadKind {
  return KINDS[(tags.highway ?? '').replace(/_link$/, '')] ?? 'other'
}

function lanesOf(tags: Record<string, string>): number {
  const tagged = parseInt(tags.lanes, 10)
  if (tagged >= 1) return tagged
  return ['primary', 'secondary'].includes(kindOf(tags)) ? 2 : 1
}

function isOneway(tags: Record<string, string>): boolean {
  if (tags.oneway === 'no') return false
  return ['yes', 'true', '1', '-1'].includes(tags.oneway) || tags.junction === 'roundabout' || /^motorway/.test(tags.highway)
}

/** To 10 cm, which keeps cached files small. */
function rounded(p: Vec2): Vec2 {
  const round = (v: number) => Math.round(v * 10) / 10 + 0 // + 0 turns -0 into 0
  return { x: round(p.x), y: round(p.y) }
}
