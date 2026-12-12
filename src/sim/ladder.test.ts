import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import { crowdLadder, ladderRun, ladderStep, searchLadder, type LadderJob, type LadderRun } from './ladder'
import { expectedPeople } from './safeLimit'

const calm = { ...exampleEveningRush, walkers: 150, cars: 0, twoWheelers: 0, arrivalEndMin: 10, durationMin: 15 }
const rush = { ...exampleEveningRush, arrivalEndMin: 10, durationMin: 20 }

describe('crowdLadder', { timeout: 300_000 }, () => {
  it('finds no crush on any rung of a calm event, and says how many people each rung is', () => {
    const steps = crowdLadder(exampleTemple, calm, [1, 2], 2)
    expect(steps.map((s) => s.factor)).toEqual([1, 2])
    expect(steps.map((s) => s.people)).toEqual([150, 300])
    for (const s of steps) {
      expect(s.crushRuns).toBe(0)
      expect(s.runs).toBe(2)
      expect(s.firstCrushAtMin).toBeUndefined()
      expect(s.where).toBeUndefined()
    }
  })

  it('says when and where a crushing rung starts, and gives the same ladder on several workers', async () => {
    const steps = crowdLadder(exampleTemple, rush, [1, 2], 2)
    expect(steps[0].people).toBe(expectedPeople(rush))
    for (const s of steps) {
      expect(s.crushRuns).toBe(s.runs)
      expect(s.firstCrushAtMin).toBeGreaterThan(0)
      expect(s.firstCrushAtMin).toBeLessThan(rush.durationMin)
      expect(s.where).toMatch(/^the /)
      expect(s.minutesAboveDanger.min).toBeGreaterThanOrEqual(1)
      expect(s.minutesAboveDanger.max).toBeGreaterThanOrEqual(s.minutesAboveDanger.min)
    }

    const run = async (_: number, job: LadderJob): Promise<LadderRun> => ladderRun(exampleTemple, rush, job)
    const progress: number[] = []
    const shared = await searchLadder(exampleTemple, rush, 3, run, (f) => progress.push(f), [1, 2], 2)
    expect(shared).toEqual(steps)
    expect(progress.at(-1)).toBeCloseTo(1, 10)
  })

  it('counts a run as a crush run only from a full minute, and takes the earliest of those for when', () => {
    const at = { x: 0, y: 0 }
    const step = ladderStep(exampleTemple, rush, 2, [
      { minutesAboveDanger: 0.5, firstDanger: { tSec: 30, at } },
      { minutesAboveDanger: 4, firstDanger: { tSec: 600, at } },
      { minutesAboveDanger: 0 },
    ])
    expect(step.crushRuns).toBe(1)
    expect(step.firstCrushAtMin).toBe(10)
    expect(step.minutesAboveDanger).toEqual({ min: 0, max: 4 })
  })
})
