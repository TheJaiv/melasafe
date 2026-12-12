import type { Layout, LayoutElement, Vec2 } from '../shared/types'

// Mistakes in a drawing that run without complaint and give a wrong answer: a hole beside a gate
// (people walk round the gate), "where people go" sticking out past a wall (people arrive from
// outside), and sources drawn outside the simulated box (they are moved to its edge).

const TOUCH_M = 0.75 // ends closer than this are joined: the grid's 1 m cells close them
const MIN_GAP_M = 1.5 // narrower breaks are mostly closed by the 1 m grid, or are doorways in traced buildings
const MAX_GAP_M = 5 // a wider opening is taken to be meant
const MAX_LISTED = 3
const TRACED = 20 // dozens of breaks mean a traced outline, not a slip of the hand: say nothing

/** Plain-language warnings about the drawing; empty when nothing looks wrong. */
export function checkDrawing(layout: Layout): string[] {
  return [...openings(layout), ...targetsAcrossWalls(layout), ...outsideBox(layout)]
}

const ofKind = (layout: Layout, kind: LayoutElement['kind']) => layout.elements.filter((e) => e.kind === kind && e.points.length > 0)

/** Short holes between the end of a wall and the end of another wall or a gate. */
function openings(layout: Layout): string[] {
  const walls = ofKind(layout, 'wall')
  const gates = ofKind(layout, 'gate')
  const gateEnds = gates.flatMap((g) => [g.points[0], g.points.at(-1)!])
  // Wall ends that touch nothing else.
  const loose = walls.flatMap((wall) =>
    [0, wall.points.length - 1].flatMap((i) => {
      const p = wall.points[i]
      const touches = [...walls, ...gates].some((other) =>
        segments(other.points).some(([a, b], k) => {
          const own = other === wall && (k === i || k === i - 1)
          return !own && distanceToSegment(p, a, b) <= TOUCH_M
        }),
      )
      return touches ? [] : [{ p, wall }]
    }),
  )
  // Each loose end pairs with the nearest loose end or gate end within reach, once.
  const gaps: { a: Vec2; b: Vec2; width: number }[] = []
  const used = new Set<Vec2>()
  for (const { p } of loose) {
    if (used.has(p)) continue
    const near = [...gateEnds, ...loose.map((l) => l.p)]
      .filter((q) => q !== p && !used.has(q))
      .map((q) => ({ q, width: Math.hypot(q.x - p.x, q.y - p.y) }))
      .filter((c) => c.width >= MIN_GAP_M && c.width <= MAX_GAP_M)
      .sort((x, y) => x.width - y.width)[0]
    if (!near) continue
    used.add(p).add(near.q)
    gaps.push({ a: p, b: near.q, width: near.width })
  }
  if (gaps.length > TRACED) return []
  const middle = centreOf(walls.flatMap((w) => w.points))
  const listed = gaps
    .sort((x, y) => y.width - x.width)
    .slice(0, MAX_LISTED)
    .map(
      (g) =>
        `There is a ${g.width.toFixed(1)} m opening in the wall on the ${side({ x: (g.a.x + g.b.x) / 2, y: (g.a.y + g.b.y) / 2 }, middle)} side, with no gate. People can walk through it: close it, or draw a gate there.`,
    )
  return gaps.length > MAX_LISTED ? [...listed, `${gaps.length - MAX_LISTED} more openings like these.`] : listed
}

function targetsAcrossWalls(layout: Layout): string[] {
  const walls = ofKind(layout, 'wall').flatMap((w) => segments(w.points))
  return ofKind(layout, 'target')
    .filter((t) => segments([...t.points, t.points[0]]).some(([a, b]) => walls.some(([c, d]) => cross(a, b, c, d))))
    .map((t) => `"${t.label ?? 'Where people go'}" crosses a wall, so people can arrive from outside it. Keep the whole shape inside the walls.`)
}

function outsideBox(layout: Layout): string[] {
  const { min, max } = layout.walkArea
  const out = (e: LayoutElement) => e.points[0].x < min.x || e.points[0].x > max.x || e.points[0].y < min.y || e.points[0].y > max.y
  const count = (kind: LayoutElement['kind']) => ofKind(layout, kind).filter(out).length
  const names: [LayoutElement['kind'], string][] = [
    ['spawn', '"Where people come from"'],
    ['dropoff', 'Drop-off'],
  ]
  return names.flatMap(([kind, name]) => {
    const n = count(kind)
    if (n === 0) return []
    return [`${n} ${name} ${n === 1 ? 'point is' : 'points are'} outside the dashed box and will be moved to its edge. Move ${n === 1 ? 'it' : 'them'} inside.`]
  })
}

// ---------------------------------------------------------------- geometry

function segments(points: Vec2[]): [Vec2, Vec2][] {
  return points.slice(1).map((b, i) => [points[i], b])
}

/** Whether the two segments cross properly; touching at an end does not count. */
function cross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const turn = (p: Vec2, q: Vec2, r: Vec2) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  return turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0
}

function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length))
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

function centreOf(points: Vec2[]): Vec2 {
  const n = Math.max(1, points.length)
  return { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n }
}

/** y points north. */
function side(p: Vec2, middle: Vec2): string {
  const dx = p.x - middle.x
  const dy = p.y - middle.y
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'east' : 'west'
  return dy >= 0 ? 'north' : 'south'
}
