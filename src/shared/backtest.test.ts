// D03: the Elphinstone Road back-test. The reported sizes are in the layout, and the run puts the worst
// crowding on the exit stairs, where the reports place the crush, whatever the (assumed) crowd size.
import { describe, expect, it } from 'vitest'
import { runSimulation } from '../sim/engine'
import { elphinstoneBridge, elphinstoneMorning, elphinstoneReported } from './backtest'
import { DENSITY_DANGER } from './types'

const FAST = { cellSize: 1, dtSec: 1, frameEverySec: 10, fast: true }
const onExitStairs = (p: { x: number; y: number }) => p.x >= 11.5 && p.x <= 14.6 && Math.abs(p.y) >= 2 && Math.abs(p.y) <= 13
const length = (pts: { x: number; y: number }[]) => pts.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0)

describe('Elphinstone Road back-test (D03)', () => {
  it('uses the reported sizes: a 5 m by 32 m deck and two 2.1 m exits', () => {
    const byId = (id: string) => elphinstoneBridge.elements.find((e) => e.id === id)!
    expect(length(byId('deck-west').points)).toBe(5)
    expect(byId('deck-north-w').points[0].x).toBe(-16)
    expect(byId('deck-north-e').points[1].x).toBe(16)
    const exits = elphinstoneBridge.elements.filter((e) => e.kind === 'gate')
    expect(exits.map((g) => [g.role, g.width])).toEqual([
      ['exit', 2.1],
      ['exit', 2.1],
    ])
    expect(elphinstoneMorning.mode).toBe('exit-all')
  })

  it('puts the worst crowding on the exit stairs, at crush density, and everyone gets out', () => {
    const r = runSimulation(elphinstoneBridge, elphinstoneMorning, FAST)
    expect(r.warnings ?? []).toEqual([])
    expect(r.metrics.peakDensity).toBeGreaterThanOrEqual(DENSITY_DANGER)
    expect(onExitStairs(r.metrics.peakDensityAt)).toBe(true)
    expect(Math.abs(r.metrics.peakDensityAt.x - elphinstoneReported.at.x)).toBeLessThan(2)
    expect(r.metrics.minutesAboveDanger).toBeGreaterThan(5)
    expect(r.metrics.timeToClearMin).toBeLessThan(elphinstoneMorning.durationMin)
  })

  it('finds the same place with a much smaller crowd, so the place does not hang on the assumed 3,000', () => {
    const r = runSimulation(elphinstoneBridge, { ...elphinstoneMorning, walkers: 400 }, FAST)
    expect(onExitStairs(r.metrics.peakDensityAt)).toBe(true)
    // ...but it is shorter: the crowd size changes how long, not where.
    expect(r.metrics.minutesAboveDanger).toBeLessThan(runSimulation(elphinstoneBridge, elphinstoneMorning, FAST).metrics.minutesAboveDanger)
  })
})
