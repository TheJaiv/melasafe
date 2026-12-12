// D03: the Elphinstone Road back-test. The reported sizes are in the layout, and the run puts the worst
// crowding on the exit stairs, where the reports place the crush, whatever the (assumed) crowd size.
import { describe, expect, it } from 'vitest'
import { runSimulation } from '../sim/engine'
import { simulateRange } from '../sim/range'
import { safeLimit } from '../sim/safeLimit'
import { elphinstoneBridge, elphinstoneHeld, elphinstoneHeldWider, elphinstoneMorning, elphinstoneReported, elphinstoneResults, elphinstoneWiderStairs } from './backtest'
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
  }, 30_000) // one full simulation run: about 3 s alone, over 5 s when the whole suite runs in parallel

  it('finds the same place with a much smaller crowd, so the place does not hang on the assumed 3,000', () => {
    const r = runSimulation(elphinstoneBridge, { ...elphinstoneMorning, walkers: 400 }, FAST)
    expect(onExitStairs(r.metrics.peakDensityAt)).toBe(true)
    // ...but it is shorter: the crowd size changes how long, not where.
    expect(r.metrics.minutesAboveDanger).toBeLessThan(runSimulation(elphinstoneBridge, elphinstoneMorning, FAST).metrics.minutesAboveDanger)
  })

  it('the recorded three runs match the engine: as it happened, the permission check, and with precautions', () => {
    const r = elphinstoneResults
    const close = (got: number, want: number, tol: number) => expect(Math.abs(got - want), `${got} vs ${want}`).toBeLessThanOrEqual(tol)
    const before = simulateRange(elphinstoneBridge, elphinstoneMorning)
    expect(before.crushRuns).toBe(r.asItHappened.crushRuns)
    close(before.minutesAboveDanger.min, r.asItHappened.minutesAtCrushRisk[0], 0.1)
    close(before.minutesAboveDanger.max, r.asItHappened.minutesAtCrushRisk[1], 0.1)
    expect(safeLimit(elphinstoneBridge, elphinstoneMorning).people).toBe(r.asItHappened.safeLimit)

    const after = simulateRange(elphinstoneWiderStairs, elphinstoneMorning)
    expect(after.crushRuns).toBe(r.withPrecautions.crushRuns)
    close(after.minutesAboveDanger.min, r.withPrecautions.minutesAtCrushRisk[0], 0.1)
    close(after.minutesAboveDanger.max, r.withPrecautions.minutesAtCrushRisk[1], 0.1)
    expect(safeLimit(elphinstoneWiderStairs, elphinstoneMorning).people).toBe(r.withPrecautions.safeLimit)
    // The precaution helps but does not make 3,000 at once safe.
    expect(after.minutesAboveDanger.max).toBeLessThan(before.minutesAboveDanger.min)
  }, 60_000) // 30 simulation runs: about 5 s alone, slower when the whole suite runs in parallel

  it('holding people on the platforms (A23 batches): still brief crush risk on the stairs as built, under a minute with wider stairs', () => {
    const r = elphinstoneResults
    const close = (got: number, want: number, tol: number) => expect(Math.abs(got - want), `${got} vs ${want}`).toBeLessThanOrEqual(tol)
    expect(elphinstoneHeld.releaseBatch).toEqual({ size: r.held.batch, everyMin: 5 })
    expect(elphinstoneHeldWider.releaseBatch).toEqual({ size: r.heldWider.batch, everyMin: 5 })
    const held = simulateRange(elphinstoneBridge, elphinstoneHeld)
    expect(held.crushRuns).toBe(r.held.crushRuns)
    close(held.minutesAboveDanger.min, r.held.minutesAtCrushRisk[0], 0.1)
    close(held.minutesAboveDanger.max, r.held.minutesAtCrushRisk[1], 0.1)
    close(held.timeToClearMin.min, r.held.allOffMin[0], 0.2)
    close(held.timeToClearMin.max, r.held.allOffMin[1], 0.2)
    const both = simulateRange(elphinstoneWiderStairs, elphinstoneHeldWider)
    expect(both.crushRuns).toBe(r.heldWider.crushRuns)
    expect(both.peakAtCap).toBe(false)
    close(both.minutesAboveDanger.min, r.heldWider.minutesAtCrushRisk[0], 0.1)
    close(both.minutesAboveDanger.max, r.heldWider.minutesAtCrushRisk[1], 0.1)
    close(both.timeToClearMin.min, r.heldWider.allOffMin[0], 0.2)
    close(both.timeToClearMin.max, r.heldWider.allOffMin[1], 0.2)
  }, 120_000)

  it('an everyone-leaves run with release batches keeps the rest standing on the target until their turn', () => {
    const s = { ...elphinstoneMorning, walkers: 300, releaseBatch: { size: 100, everyMin: 5 }, durationMin: 20 }
    const r = runSimulation(elphinstoneBridge, s, { cellSize: 1, dtSec: 0.5, frameEverySec: 60, fast: false })
    const onPlatforms = (t: number) => {
      const f = r.frames.find((x) => x.tSec >= t)!
      let n = 0
      for (let i = 1; i < f.people.length; i += 2) if (f.people[i] < -12.5) n++
      return n
    }
    expect(onPlatforms(240)).toBeGreaterThanOrEqual(195) // the second and third hundred are still waiting at 4 min
    expect(onPlatforms(540)).toBeGreaterThanOrEqual(95) // the third hundred at 9 min
    expect(onPlatforms(1140)).toBe(0) // all gone after the last release
  })
})
