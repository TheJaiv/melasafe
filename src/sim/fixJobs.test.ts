import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from './engine'
import { candidateFixes, findBestFixes } from './fixit'
import { runFixJob, searchFixes, type FixJob, type FixJobResult } from './fixJobs'
import { score } from './score'

// Its own file because it takes a while: vitest runs files side by side, not the tests inside one.

// The example temple in a short rush, so it crushes (the event fixes are only tried then) and runs fast.
const rush = { ...exampleEveningRush, arrivalEndMin: 10, durationMin: 30 }

describe('searchFixes', { timeout: 300_000 }, () => {
  it('gives what findBestFixes gives, whatever order the workers finish in', async () => {
    const before = runSimulation(exampleTemple, rush, { ...DEFAULT_SIM_OPTIONS, fast: true })
    expect(before.metrics.minutesAboveDanger).toBeGreaterThan(0)
    const expected = findBestFixes(exampleTemple, rush, 6)
    expect(expected.length).toBeGreaterThan(1)

    // Run every job first: a job blocks this thread, so timers set between jobs would fire in order.
    const inProgress: number[] = []
    const jobs: FixJob[] = [{ type: 'events' }, ...candidateFixes(exampleTemple).map((_, index): FixJob => ({ type: 'candidate', index }))]
    const results = jobs.map((job) => runFixJob(exampleTemple, rush, job, (f) => inProgress.push(f)))
    expect(inProgress.at(-1)).toBeCloseTo(1, 10)

    const progress: number[] = []
    const finished: number[] = []
    // Then hand them back as workers would: whenever each is ready, not in the order asked.
    const run = (_: number, job: FixJob, onProgress: (f: number) => void) => {
      const j = job.type === 'events' ? 0 : job.index + 1
      return new Promise<FixJobResult>((resolve) =>
        setTimeout(() => {
          onProgress(0.5)
          finished.push(j)
          resolve(structuredClone(results[j]))
        }, 20 - (j % 4) * 5),
      )
    }
    const { fixes, baseScore } = await searchFixes(exampleTemple, 6, 4, run, (f) => progress.push(f))

    expect(finished).not.toEqual([...finished].sort((a, b) => a - b))
    expect(baseScore).toBe(score(before.metrics))
    expect(fixes).toEqual(expected)
    expect(progress).toEqual([...progress].sort((a, b) => a - b))
    expect(progress.at(-1)).toBeCloseTo(1, 10)
  })
})
