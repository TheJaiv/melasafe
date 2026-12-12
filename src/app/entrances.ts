// Where people go in (B37). On a place of the user's own, the place people go has walls on its outline and people go in only by
// its entrances: gates on that outline, which the user taps and gives a width. Or the user says it is open ground. Until one of
// the two is answered the simulation does not run. Pure and tested; the walls are added at run time only, like the map's
// buildings (B30), so the drawing that is kept, shared and printed stays the user's own. Demos keep their drawn layouts.
import type { Layout, LayoutElement, Vec2 } from '../shared/types'
import { buildGrid, cellAt } from '../sim/grid'
import { isDrawnRoad } from './editor/editorModel'
import { area, edges, inside, OUTLINE_PREFIX, partIn, segDist, withBuildings, withoutBuildings } from './tileBuildings'

/** A gate this close to the outline of a place is its entrance. */
const ON_OUTLINE_M = 2
/** A tap this close to the outline marks an entrance there. */
export const TAP_REACH_M = 15
export const ENTRANCE_WIDTH_M = 3
export const MIN_WIDTH_M = 0.5
export const MAX_WIDTH_M = 30
/** Two taps this close are the same entrance (a double tap on a phone). */
const SAME_SPOT_M = 3

const places = (layout: Layout) => layout.elements.filter((e) => e.kind === 'target' && e.points.length >= 3)
export const placeName = (t: LayoutElement) => t.label?.trim() || 'the place people go'
const middle = (pts: Vec2[]): Vec2 => ({ x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length })
const ends = (g: LayoutElement): [Vec2, Vec2] => [g.points[0], g.points[g.points.length - 1]]
const gateMiddle = (g: LayoutElement) => middle(ends(g))
const toOutline = (p: Vec2, outline: Vec2[]) => Math.min(...edges(outline, true).map(([a, b]) => segDist(p, a, b)))

/** The gates on the outline of a place that people can go in by. */
export function entrancesOf(layout: Layout, place: LayoutElement): LayoutElement[] {
  return layout.elements.filter((e) => e.kind === 'gate' && e.role !== 'exit' && e.points.length > 0 && toOutline(gateMiddle(e), place.points) <= ON_OUTLINE_M)
}

/** True when drawn walls with gates already stand round the place (a temple compound), so nobody gets there but by a gate. */
function behindGates(layout: Layout, place: LayoutElement): boolean {
  if (!layout.elements.some((e) => e.kind === 'gate') || !layout.elements.some((e) => e.kind === 'wall' || e.kind === 'barrier')) return false
  const grid = buildGrid(layout, 1)
  const { w, h } = grid
  const gates = new Set(Object.values(grid.gateCells).flat())
  const seen = new Uint8Array(w * h)
  const queue: number[] = []
  const add = (c: number) => {
    if (seen[c] || grid.blocked[c] || gates.has(c)) return
    seen[c] = 1
    queue.push(c)
  }
  for (const p of [middle(place.points), ...place.points]) {
    const c = cellAt(grid, p)
    if (c >= 0) add(c)
  }
  let gate = false
  for (let k = 0; k < queue.length; k++) {
    const c = queue[k]
    const col = c % w
    if (col === 0 || col === w - 1 || c < w || c >= w * (h - 1)) return false // out to the edge of the map without a gate
    for (const n of [c - 1, c + 1, c - w, c + w]) {
      if (gates.has(n)) gate = true
      add(n)
    }
  }
  return gate && !grid.spawnCells.some((c) => seen[c])
}

/** The places people go that still need an answer: no entrance, not open ground, and not behind drawn walls with gates. */
export function placesToAsk(layout: Layout): LayoutElement[] {
  return places(layout).filter((t) => !t.open && entrancesOf(layout, t).length === 0 && !behindGates(layout, t))
}

/** The question that stops a run, or null when every place people go has an entrance or is open ground. */
export function entranceQuestion(layout: Layout): string | null {
  const [first] = placesToAsk(layout)
  return first ? `Where do people go in? Tap the edge of ${placeName(first)} where the entrance is.` : null
}

/** "east": which way the wall faces where an entrance is. y points north. */
export function sideOf(place: LayoutElement, [a, b]: [Vec2, Vec2]): string {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
  let dx = (b.y - a.y) / length
  let dy = -(b.x - a.x) / length
  const at = middle([a, b])
  if (inside({ x: at.x + dx, y: at.y + dy }, place.points)) [dx, dy] = [-dx, -dy]
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'east' : 'west'
  return dy >= 0 ? 'north' : 'south'
}

export const clampWidth = (v: number) => (Number.isFinite(v) ? Math.min(MAX_WIDTH_M, Math.max(MIN_WIDTH_M, Math.round(v * 10) / 10)) : ENTRANCE_WIDTH_M)

/** A side too short for the opening counts as this much farther away: on a notch in a building's outline the opening would reach
 * round the corner and open the wall beside it too. */
const SHORT_SIDE_M = 6

/** The two ends of an opening of `width` on the outline, as near `p` as fits on one side of it. */
function onOutline(outline: Vec2[], p: Vec2, width: number): { points: [Vec2, Vec2]; away: number } {
  const cost = ([a, b]: readonly [Vec2, Vec2]) => segDist(p, a, b) + (Math.hypot(b.x - a.x, b.y - a.y) < width ? SHORT_SIDE_M : 0)
  const [a, b] = edges(outline, true).reduce((best, e) => (cost(e) < cost(best) ? e : best))
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const ux = (b.x - a.x) / length
  const uy = (b.y - a.y) / length
  const along = (p.x - a.x) * ux + (p.y - a.y) * uy
  const half = width / 2
  // Not across a corner, unless this side is shorter than the opening.
  const at = length <= width ? length / 2 : Math.min(length - half, Math.max(half, along))
  const round = (v: number) => Math.round(v * 100) / 100
  const end = (s: number): Vec2 => ({ x: round(a.x + ux * s), y: round(a.y + uy * s) })
  return { points: [end(at - half), end(at + half)], away: segDist(p, a, b) }
}

/** An entrance where the user tapped, snapped onto the outline of the place. Null when the tap is too far from it. */
export function addEntrance(layout: Layout, placeId: string, tap: Vec2, width = ENTRANCE_WIDTH_M): Layout | null {
  const place = places(layout).find((t) => t.id === placeId)
  if (!place) return null
  const { points, away } = onOutline(place.points, tap, clampWidth(width))
  if (away > TAP_REACH_M) return null
  const at = middle(points)
  const now = entrancesOf(layout, place)
  if (now.some((g) => Math.hypot(gateMiddle(g).x - at.x, gateMiddle(g).y - at.y) < SAME_SPOT_M)) return layout
  const ids = new Set(layout.elements.map((e) => e.id))
  let n = 1
  while (ids.has(`entrance-${n}`)) n++
  const gate: LayoutElement = {
    id: `entrance-${n}`,
    kind: 'gate',
    role: 'both',
    width: clampWidth(width),
    label: `Entrance ${n} (${sideOf(place, points)} side)`,
    points,
  }
  return { ...layout, elements: [...layout.elements.map((e) => (e.id === placeId ? { ...e, open: undefined } : e)), gate] }
}

/** The same entrance with another width, still on the outline. */
export function setEntranceWidth(layout: Layout, gateId: string, width: number): Layout {
  const gate = layout.elements.find((e) => e.id === gateId)
  const place = gate && places(layout).find((t) => entrancesOf(layout, t).some((g) => g.id === gateId))
  if (!gate || !place) return layout
  const w = clampWidth(width)
  const { points } = onOutline(place.points, gateMiddle(gate), w)
  return { ...layout, elements: layout.elements.map((e) => (e.id === gateId ? { ...e, width: w, points } : e)) }
}

/** "Open ground: people can walk in from any side." Entrances marked on its outline go, or they would mean nothing. */
export function setOpenGround(layout: Layout, placeId: string, open: boolean): Layout {
  const place = places(layout).find((t) => t.id === placeId)
  if (!place) return layout
  const gone = new Set(open ? entrancesOf(layout, place).filter((g) => g.id.startsWith('entrance-')).map((g) => g.id) : [])
  return {
    ...layout,
    elements: layout.elements.filter((e) => !gone.has(e.id)).map((e) => (e.id === placeId ? { ...e, open: open || undefined } : e)),
  }
}

/** The building the place is on, when its outline should be the edge of the place: the biggest one that holds the middle of the
 * drawn shape or half of it. Null when there is none. The map draws one building as several shapes, one inside another, so
 * the biggest is the whole of it. */
export function buildingUnder(place: LayoutElement, buildings: Vec2[][]): Vec2[] | null {
  const c = middle(place.points)
  return buildings.filter((b) => inside(c, b) || partIn(place.points, b) >= 0.5).sort((a, b) => area(b) - area(a))[0] ?? null
}

/** The outline with the stretches in front of `gaps` left out, as lines. */
function outlineWithout(outline: Vec2[], gaps: { at: Vec2; width: number }[]): Vec2[][] {
  if (gaps.length === 0) return [[...outline, outline[0]]]
  const lines: Vec2[][] = []
  let line: Vec2[] = []
  for (const [a, b] of edges(outline, true)) {
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const steps = Math.max(1, Math.ceil(length / 0.5))
    for (let k = line.length ? 1 : 0; k <= steps; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps }
      if (gaps.some((g) => Math.hypot(p.x - g.at.x, p.y - g.at.y) <= g.width / 2)) {
        if (line.length > 1) lines.push(line)
        line = []
      } else line.push(p)
    }
  }
  if (line.length > 1) lines.push(line)
  return lines
}

/** Walls on the outline of every place with an entrance. An entrance a little off the outline is moved onto it, unless it is in a
 * wall the user drew beside it: then the place's own wall is left open in front of it. */
function withPlaceWalls(layout: Layout): Layout {
  const walls: LayoutElement[] = []
  const walled = new Set<string>()
  const moved = new Map<string, Vec2[]>()
  const drawn = layout.elements.filter((e) => e.kind === 'wall' || e.kind === 'barrier')
  for (const place of places(layout)) {
    const gates = place.open ? [] : entrancesOf(layout, place)
    if (gates.length === 0) continue
    walled.add(place.id)
    const gaps: { at: Vec2; width: number }[] = []
    for (const g of gates) {
      const at = gateMiddle(g)
      const width = g.width ?? Math.hypot(ends(g)[1].x - ends(g)[0].x, ends(g)[1].y - ends(g)[0].y)
      const inDrawnWall = drawn.some((w) => w.points.length > 1 && edges(w.points, false).some(([a, b]) => segDist(at, a, b) <= 1))
      if (inDrawnWall) gaps.push({ at: middle(onOutline(place.points, at, width).points), width })
      else if (toOutline(at, place.points) > 0.3) moved.set(g.id, onOutline(place.points, at, width).points)
    }
    outlineWithout(place.points, gaps).forEach((points, k) => walls.push({ id: `${OUTLINE_PREFIX}${place.id}-${k + 1}`, kind: 'wall', points }))
  }
  if (walls.length === 0) return layout
  return {
    ...layout,
    elements: [
      ...layout.elements.map((e) => (moved.has(e.id) ? { ...e, points: moved.get(e.id)! } : walled.has(e.id) ? { ...e, walled: true } : e)),
      ...walls,
    ],
  }
}

/** The roads, paths and lawns the map shows round a place (A38). */
export type Paths = Pick<Layout, 'walkways' | 'openGround'>

/** The one layout the simulation runs on for a place of the user's own: the drawing, the map's buildings as solid blocks (B30;
 * null when they are off or did not load), the walls of the places people go (B37), and the roads and paths people keep to (A38;
 * null when they are off or did not load), with the roads the user drew. */
export function runLayout(layout: Layout, buildings: Vec2[][] | null, paths: Paths | null = null): Layout {
  const own = withoutBuildings(layout)
  const run = withPlaceWalls(buildings ? withBuildings(own, buildings) : own)
  if (!paths?.walkways?.length) return run
  const drawn = layout.roads.segments.filter((s) => isDrawnRoad(s.id)).map((s) => ({ points: s.points, width: Math.max(3, s.lanes * 2) }))
  return { ...run, walkways: [...paths.walkways, ...drawn], ...(paths.openGround?.length && { openGround: paths.openGround }) }
}
