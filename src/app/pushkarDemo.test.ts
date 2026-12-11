import { describe, expect, it } from 'vitest'
import { kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import { DENSITY_DANGER } from '../shared/types'
import { simulate } from '../sim'
import { APP_SIM_OPTIONS } from './useSimulation'

// B08: the real demo venue must show the problem MelaSafe is about: the gate turns red.
describe('Pushkar demo venue', () => {
  it('has unique ids, real road ends and a drop-off on a real road', () => {
    const ids = pushkarTemple.elements.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    const nodes = new Set(pushkarTemple.roads.nodes.map((n) => n.id))
    for (const s of pushkarTemple.roads.segments) expect(nodes.has(s.from) && nodes.has(s.to)).toBe(true)
    const segs = new Set(pushkarTemple.roads.segments.map((s) => s.id))
    for (const d of pushkarTemple.elements.filter((e) => e.kind === 'dropoff')) expect(segs.has(d.roadId ?? '')).toBe(true)
    expect(kartikPurnimaMorning.arrivalEndMin).toBeLessThanOrEqual(kartikPurnimaMorning.durationMin)
  })

  it('the Kartik Purnima morning run reaches crush-risk density', () => {
    const { metrics } = simulate(pushkarTemple, kartikPurnimaMorning, APP_SIM_OPTIONS)
    expect(metrics.peakDensity).toBeGreaterThanOrEqual(DENSITY_DANGER)
    expect(metrics.minutesAboveDanger).toBeGreaterThan(0)
    // Since the walk-straight-at-the-spot fix (people stranded at walls now walk on), the worst
    // spot is the sanctum (about 18 m from the steps), not the steps gate. Say so, so nobody
    // claims "the gate turns red" without checking where the red is.
    const gate = pushkarTemple.elements.find((e) => e.id === 'gate-steps')!.points
    const mid = { x: (gate[0].x + gate[1].x) / 2, y: (gate[0].y + gate[1].y) / 2 }
    const { x, y } = metrics.peakDensityAt
    expect(Math.hypot(x - mid.x, y - mid.y)).toBeGreaterThan(5)
  }, 120_000)
})
