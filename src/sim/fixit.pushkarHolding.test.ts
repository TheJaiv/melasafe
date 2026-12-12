import { describe, expect, it } from 'vitest'
import { kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from './engine'
import { findBestFixes } from './fixit'

// Split out of fixit.test.ts so vitest runs it in its own worker, in parallel with the other files.
// Tests in one file run one after another, and this one takes about 40 s on its own.
// Test code is unchanged from fixit.test.ts.

// A23: fixes organisers can do on the day (the other operational-fixes tests stay in fixit.test.ts).
describe('operational fixes', { timeout: 300_000 }, () => {
  it('holding-area on the Pushkar demo cuts time at crush risk by at least 10% in the full run', { timeout: 300_000 }, () => {
    const fixes = findBestFixes(pushkarTemple, kartikPurnimaMorning, 6)
    const held = fixes.find((f) => f.fix.kind === 'holding-area')
    expect(held?.scenario?.releaseBatch).toBeDefined()
    const full = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 600 }
    const before = runSimulation(pushkarTemple, kartikPurnimaMorning, full).metrics
    const after = runSimulation(pushkarTemple, held!.scenario!, full).metrics
    expect(after.minutesAboveDanger).toBeLessThanOrEqual(before.minutesAboveDanger * 0.9)
  })
})
