import { describe, expect, it } from 'vitest'
import { kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from './engine'
import { findBestFixes } from './fixit'

// Split out of fixit.test.ts so vitest runs it in its own worker, in parallel with the other files.
// Tests in one file run one after another, and this one takes about 40 s on its own.
// Test code is unchanged from fixit.test.ts.

// A19: spread the arrivals (the other stagger-arrivals tests stay in fixit.test.ts).
describe('stagger arrivals', { timeout: 300_000 }, () => {
  it('on the Pushkar demo it cuts time at crush risk by at least 10% in the full run, and Fix it returns it with its scenario', { timeout: 300_000 }, () => {
    const fixes = findBestFixes(pushkarTemple, kartikPurnimaMorning)
    const stagger = fixes.find((f) => f.fix.kind === 'stagger-arrivals')
    expect(stagger?.scenario).toBeDefined()
    expect(stagger!.layout).toEqual(pushkarTemple)
    const full = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 600 }
    const before = runSimulation(pushkarTemple, kartikPurnimaMorning, full).metrics
    const after = runSimulation(pushkarTemple, stagger!.scenario!, full).metrics
    expect(after.minutesAboveDanger).toBeLessThanOrEqual(before.minutesAboveDanger * 0.9)
  })
})
