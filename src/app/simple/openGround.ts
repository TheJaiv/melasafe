// A42: "It is open ground" takes the ground's real size: the lawn or pitch the map shows under the tap, else a size the user picks.
// Pure parts, tested. Points are the layout's local metres.
import type { Layout, Vec2 } from '../../shared/types'
import { area } from '../tileBuildings'
import { TARGET_SIZE_M } from './simple'

/** The squares offered where the map has no ground, side in metres. The first is the square a tap makes. */
export const GROUND_SIZES_M = [TARGET_SIZE_M, 50, 100, 200]
/** Kept free inside the 300 × 300 m box around the ground, so a way in can be tapped outside it. */
const EDGE_M = 30
/** A mapped shape smaller than this is a flower bed, not the ground. */
const MIN_GROUND_M2 = 600

export function inside(p: Vec2, ring: Vec2[]): boolean {
  let yes = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]
    const b = ring[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) yes = !yes
  }
  return yes
}

export const middleOf = (points: Vec2[]): Vec2 => ({
  x: points.reduce((s, p) => s + p.x, 0) / points.length,
  y: points.reduce((s, p) => s + p.y, 0) / points.length,
})

/** The part of `ring` inside the rectangle (Sutherland-Hodgman). */
function clip(ring: Vec2[], min: Vec2, max: Vec2): Vec2[] {
  const sides: [keyof Vec2, number, 1 | -1][] = [
    ['x', min.x, 1],
    ['x', max.x, -1],
    ['y', min.y, 1],
    ['y', max.y, -1],
  ]
  return sides.reduce((points, [axis, at, dir]) => {
    const within = (p: Vec2) => (p[axis] - at) * dir >= 0
    const cross = (a: Vec2, b: Vec2): Vec2 => {
      const t = (at - a[axis]) / (b[axis] - a[axis])
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
    }
    return points.flatMap((p, i) => {
      const prev = points[(i + points.length - 1) % points.length]
      if (within(p)) return within(prev) ? [p] : [cross(prev, p), p]
      return within(prev) ? [cross(prev, p)] : []
    })
  }, ring)
}

/** The biggest mapped ground that holds `p`, cut to the box we check. `bigger` says some of it was left out. */
export function groundUnder(p: Vec2, grounds: Vec2[][], walkArea: Layout['walkArea']): { points: Vec2[]; bigger: boolean } | null {
  const ring = grounds.filter((r) => r.length >= 3 && inside(p, r)).sort((a, b) => area(b) - area(a))[0]
  if (!ring) return null
  const points = clip(
    ring,
    { x: walkArea.min.x + EDGE_M, y: walkArea.min.y + EDGE_M },
    { x: walkArea.max.x - EDGE_M, y: walkArea.max.y - EDGE_M },
  )
  if (points.length < 3 || area(points) < MIN_GROUND_M2) return null
  return { points, bigger: area(points) < area(ring) * 0.98 }
}

/** A square of this side around `c`, moved so it stays inside the box we check. */
export function squareAt(c: Vec2, side: number, walkArea: Layout['walkArea']): Vec2[] {
  const half = side / 2
  const x = Math.min(walkArea.max.x - EDGE_M - half, Math.max(walkArea.min.x + EDGE_M + half, c.x))
  const y = Math.min(walkArea.max.y - EDGE_M - half, Math.max(walkArea.min.y + EDGE_M + half, c.y))
  return [
    { x: x - half, y: y - half },
    { x: x + half, y: y - half },
    { x: x + half, y: y + half },
    { x: x - half, y: y + half },
  ]
}
