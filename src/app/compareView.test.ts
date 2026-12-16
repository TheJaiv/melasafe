import { describe, expect, it } from 'vitest'
import type { Layout, SimResult } from '../shared/types'
import { compareView } from './compareView'

const layout: Layout = {
  version: 1,
  name: 'x',
  origin: { lat: 0, lng: 0 },
  walkArea: { min: { x: -150, y: -150 }, max: { x: 150, y: 150 } },
  elements: [{ id: 't', kind: 'target', points: [{ x: 0, y: 0 }] }],
  roads: { nodes: [], segments: [] },
}
/** A run with one person at one density the whole time, at its worst at `worstSec`. */
const run = (x: number, y: number, density: number, worstSec = 1800): SimResult => ({
  frames: [0, 60].map((tSec) => ({ tSec, people: new Float32Array([x, y]), peopleDensity: new Float32Array([density]), cars: new Float32Array(0), roadLoad: {} })),
  metrics: { peakDensity: density, minutesAboveDanger: 0, maxJamLengthM: 0, avgCarDelayMin: 0, timeToClearMin: 0, peakDensityAt: { x, y }, peakDensityAtSec: worstSec },
})
const side = (result: SimResult, l = layout) => ({ layout: l, result })

describe('what the two maps open on (B49)', () => {
  it('is the crush, close up, two minutes before its worst moment', () => {
    const { box, startSec } = compareView(side(run(5, 5, 7)), side(run(5, 5, 2)))
    expect(box.max.x - box.min.x).toBe(80) // not the 300 m box
    expect(box.min.x).toBeLessThan(5)
    expect(box.max.x).toBeGreaterThan(5)
    expect(startSec).toBe(1680)
    expect(compareView(side(run(5, 5, 7, 60)), side(run(5, 5, 2))).startSec).toBe(0)
  })

  it('keeps in view a crush that the change only moved, but not a crowd that is just busy there', () => {
    const now = side(run(5, 5, 7))
    expect(compareView(now, side(run(100, 5, 7))).box.max.x).toBeGreaterThan(100)
    expect(compareView(now, side(run(100, 5, 4))).box.max.x).toBeLessThan(100)
  })

  it('goes to the worst spot of a long thin place', () => {
    const thin = { ...layout, walkArea: { min: { x: -20, y: -150 }, max: { x: 20, y: 150 } } }
    expect(compareView(side(run(5, 50, 7), thin), side(run(5, 50, 2), thin)).box).toEqual({ min: { x: -40, y: 28 }, max: { x: 50, y: 72 } })
    // The change moved the crush to the far end (Elphinstone's new south gate): both ends are in view.
    const moved = run(-5, -100, 7)
    moved.metrics.minutesAboveDanger = 9
    expect(compareView(side(run(5, 50, 7), thin), side(moved, thin)).box).toEqual({ min: { x: -50, y: -122 }, max: { x: 50, y: 72 } })
  })
})
