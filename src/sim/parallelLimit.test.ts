import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { normalizeScenario, PRESETS } from '../app/scenario'
import { DEMOS } from '../demos/demos'
import { elphinstoneBridge, elphinstoneMorning } from '../shared/backtest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { Layout, Scenario } from '../shared/types'
import type { Crowd } from './crowd'
import { runSimulation } from './engine'
import { startFixSearch } from './findFixesInWorker'
import type { Grid } from './grid'
import { MetricsTracker } from './metrics'
import { startRun } from './runInWorker'
import { isSafe, safeLimit, scaleScenario, searchSafeLimit, type LimitRun } from './safeLimit'
import { startSafeLimit } from './safeLimitInWorker'

const FAST = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true }

describe('ending a run at the first crush (A40)', () => {
  it('says safe or not as the whole run does', { timeout: 60_000 }, () => {
    for (const f of [0.05, 0.0537, 0.06, 0.2, 1]) {
      const whole = runSimulation(elphinstoneBridge, scaleScenario(elphinstoneMorning, f), FAST).metrics.minutesAboveDanger
      expect(isSafe(elphinstoneBridge, elphinstoneMorning, { seed: elphinstoneMorning.seed, f }), `${f}`).toBe(whole === 0)
    }
  })

  it('does not end for a crowd packed only as the run starts, which has spent no time so', () => {
    const tracker = new MetricsTracker()
    const crowd = { x: [0], y: [0], waiting: 0, lastReachedSec: 0 } as unknown as Crowd
    const see = (tSec: number, density: number) => tracker.observe(tSec, crowd, {} as Grid, undefined, Float32Array.of(density))
    see(0, 6)
    see(2, 1)
    expect([tracker.hadDanger, tracker.result().minutesAboveDanger]).toEqual([false, 0])
    see(4, 6)
    expect(tracker.hadDanger).toBe(true)
  })

  it('leaves every other run whole', { timeout: 60_000 }, () => {
    const busy = { ...exampleEveningRush, walkers: 6000 }
    expect(runSimulation(exampleTemple, busy, FAST).metrics.minutesAboveDanger).toBeGreaterThan(5)
  })
})

describe('searchSafeLimit (A40)', { timeout: 120_000 }, () => {
  /** A worker that takes its own time over each answer, so they come back in another order every time. */
  const slow = (layout: Layout, scenario: Scenario, ran: string[], delay: (n: number) => number) => {
    let n = 0
    return (_: number, job: LimitRun) =>
      new Promise<boolean>((resolve) => {
        ran.push(`${job.seed} ${job.f}`)
        const safe = isSafe(layout, scenario, job)
        setTimeout(() => resolve(safe), delay(n++))
      })
  }

  it.each([1, 2, 3, 4])('gives the same answer as one run after another, with %i workers', async (workers) => {
    for (const [layout, scenario] of [
      [shantiVihar, newYearEvening],
      [elphinstoneBridge, elphinstoneMorning],
    ] as const) {
      const expected = safeLimit(layout, scenario)
      for (const delay of [(n: number) => (n * 7) % 5, (n: number) => 4 - (n % 4)]) {
        const ran: string[] = []
        expect(await searchSafeLimit(scenario, workers, slow(layout, scenario, ran, delay))).toEqual(expected)
        expect(new Set(ran).size).toBe(ran.length) // no question twice
        if (workers === 1) expect(ran.length).toBe(expected.runs) // and no guesses without a free worker
      }
    }
  })

  it('gives the same for any pattern of answers, also ones no crowd would give', async () => {
    for (let pattern = 0; pattern < 200; pattern++) {
      const answer = ({ seed, f }: LimitRun) => f < 0.051 ? pattern % 10 > 0 : Math.abs(Math.sin(pattern * 12.9898 + seed * 78.233 + f * 37.719) * 43758.5453) % 1 > 0.4
      const serial = await searchSafeLimit(newYearEvening, 1, async (_, job) => answer(job))
      const parallel = await searchSafeLimit(newYearEvening, 4, (_, job) => new Promise((r) => setTimeout(() => r(answer(job)), 0)))
      expect(parallel).toEqual(serial)
    }
  })

  it('fails when a run fails', async () => {
    await expect(searchSafeLimit(newYearEvening, 4, async () => Promise.reject(new Error('no memory')))).rejects.toThrow('no memory')
  })
})

describe('stopping the workers (A40)', () => {
  /** Never answers; remembers whether it was stopped. */
  class SilentWorker {
    static all: SilentWorker[] = []
    stopped = false
    onmessage = null
    onerror = null
    constructor() {
      SilentWorker.all.push(this)
    }
    postMessage() {}
    terminate() {
      this.stopped = true
    }
  }
  const alive = () => SilentWorker.all.filter((w) => !w.stopped).length
  const real = globalThis.Worker
  beforeEach(() => {
    SilentWorker.all = []
    ;(globalThis as { Worker: unknown }).Worker = SilentWorker
  })
  afterEach(() => {
    ;(globalThis as { Worker: unknown }).Worker = real
  })
  const demo = (walkers: number): Scenario => ({ ...newYearEvening, walkers })

  it('leaves none running after three quick switches', () => {
    for (const walkers of [100, 200, 300]) {
      const run = startRun(shantiVihar, demo(walkers))
      const limit = startSafeLimit(shantiVihar, demo(walkers))
      const fixes = startFixSearch(shantiVihar, demo(walkers))
      expect(alive()).toBeGreaterThan(1)
      for (const job of [run, limit, fixes]) job.cancel()
      expect(alive()).toBe(0)
    }
  })

  it('finds the plan\'s search again from the event as Make it safer passes it, for every demo and preset', () => {
    for (const scenario of [...DEMOS.map((d) => d.scenario), ...PRESETS.map((p) => p.scenario)]) {
      const plan = startSafeLimit(shantiVihar, scenario)
      const fixes = startSafeLimit(shantiVihar, normalizeScenario(scenario))
      expect(fixes.done, scenario.name).toBe(plan.done)
      plan.cancel()
      fixes.cancel()
    }
  })

  it('shares one search between the plan and Make it safer, and stops it when neither wants it', () => {
    const plan = startSafeLimit(shantiVihar, demo(400))
    const workers = alive()
    const fixes = startFixSearch(shantiVihar, demo(400))
    expect(alive()).toBe(workers)
    expect(startSafeLimit(shantiVihar, { ...demo(400), startClock: '20:00' }).done).toBe(plan.done)
    expect(startSafeLimit(shantiVihar, demo(401)).done).not.toBe(plan.done)
    plan.cancel()
    plan.cancel() // a second cancel does not count for someone else
    expect(SilentWorker.all.slice(0, workers).some((w) => w.stopped)).toBe(false)
    fixes.cancel()
  })
})
