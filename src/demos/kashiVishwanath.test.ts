import { describe, expect, it } from 'vitest'
import type { Vec2 } from '../shared/types'
import { DENSITY_DANGER } from '../shared/types'
import { simulate } from '../sim'
import { kashiOrdinaryDay, kashiRecordDay, kashiVishwanathDham as dham } from './kashiVishwanath'

const inside = (p: Vec2, poly: Vec2[]) => {
  let c = false
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i]
    const b = poly[i + 1]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}
const element = (id: string) => dham.elements.find((e) => e.id === id)!

describe('Kashi Vishwanath Dham demo venue', () => {
  it('has unique ids, roads that join up, and everything inside the walk area', () => {
    const ids = dham.elements.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    const nodes = new Set(dham.roads.nodes.map((n) => n.id))
    for (const s of dham.roads.segments) expect(nodes.has(s.from) && nodes.has(s.to), s.id).toBe(true)
    const { min, max } = dham.walkArea
    for (const e of dham.elements) {
      for (const p of e.points) expect(p.x >= min.x && p.x <= max.x && p.y >= min.y && p.y <= max.y, `${e.id} ${p.x},${p.y}`).toBe(true)
    }
  })

  it('puts the darshan area inside the Dham and the two arrival points outside it', () => {
    const wall = element('wall-dham').points
    for (const p of element('target-sanctum').points) expect(inside(p, wall) || Math.abs(p.y) < 30).toBe(true)
    expect(inside({ x: 0, y: 0 }, wall)).toBe(true)
    for (const id of ['spawn-north-west', 'spawn-ganga']) expect(inside(element(id).points[0], wall), id).toBe(false)
  })

  it("takes the darshan rate from the day's count: 6,55,878 over about 20 hours is about 547 a minute", () => {
    expect(Math.round(655_878 / (20 * 60))).toBe(547)
    expect(element('target-sanctum').throughputPerMin).toBe(550)
    // The busiest 10 minutes are ASSUMED to run at 1.5 times the day's average.
    expect(kashiRecordDay.walkers).toBe(Math.round(((655_878 / 1200) * 1.5 * 10) / 100) * 100) // 8,198 rounded to the nearest 100
    expect(kashiRecordDay.arrivalEndMin - kashiRecordDay.arrivalStartMin).toBe(10)
  })

  it('runs: everyone reaches the darshan area and the model shows crush-risk density somewhere', () => {
    const { metrics, warnings } = simulate(dham, kashiRecordDay, { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true })
    expect(warnings ?? []).toEqual([])
    expect(metrics.timeToClearMin).toBeLessThan(kashiRecordDay.durationMin)
    expect(metrics.peakDensity).toBeGreaterThanOrEqual(DENSITY_DANGER)
  }, 120_000)

  // A34. Not a demo card: the verdict is Tight, not Safe (board/DECISIONS.md).
  it('runs an ordinary day, above 1.5 lakh devotees, with no crush risk', () => {
    expect(kashiOrdinaryDay.walkers).toBe(Math.round(((150_000 / 1200) * 1.5 * 10) / 100) * 100) // 1,875 rounded to the nearest 100
    const { metrics } = simulate(dham, kashiOrdinaryDay, { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true })
    expect(metrics.minutesAboveDanger).toBe(0)
  }, 120_000)
})
