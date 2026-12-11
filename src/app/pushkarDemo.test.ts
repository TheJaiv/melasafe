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

  it('the Kartik Purnima morning run turns the gate red', () => {
    const { metrics, frames } = simulate(pushkarTemple, kartikPurnimaMorning, APP_SIM_OPTIONS)
    expect(metrics.peakDensity).toBeGreaterThanOrEqual(DENSITY_DANGER)
    // Someone within 5 m of the steps stands at crush-risk density at some point.
    const gate = pushkarTemple.elements.find((e) => e.id === 'gate-steps')!.points
    const mid = { x: (gate[0].x + gate[1].x) / 2, y: (gate[0].y + gate[1].y) / 2 }
    let atGate = 0
    for (const f of frames)
      for (let i = 0; i < f.peopleDensity.length; i++)
        if (Math.hypot(f.people[2 * i] - mid.x, f.people[2 * i + 1] - mid.y) < 5) atGate = Math.max(atGate, f.peopleDensity[i])
    expect(atGate).toBeGreaterThanOrEqual(DENSITY_DANGER)
  }, 120_000)
})
