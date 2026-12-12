import { describe, expect, it } from 'vitest'
import type { PlanBarricade } from '../shared/types'
import { quietNote } from './barricadeCheck'

const b = (reason: string): PlanBarricade => ({ id: 'B1', kind: 'queue', points: [], reason }) as unknown as PlanBarricade

describe('barricade check note (A28b)', () => {
  it('drops the note when both runs give the same minutes at crush risk', () => {
    const same = b('Queue rails at the steps. Checked in the simulator: with these in place the crowd spends 99 minutes at crush risk, against 99 minutes without.')
    expect(quietNote(same).reason).toBe('Queue rails at the steps.')
  })

  it('keeps it when the run shows a difference, or speaks of density', () => {
    const fewer = b('Rails. Checked in the simulator: with these in place the crowd spends 12 minutes at crush risk, against 20 minutes without.')
    expect(quietNote(fewer)).toEqual(fewer)
    const density = b('Rails. Checked in the simulator: with these in place the busiest spot reaches 3.1 people per m², against 3.4 without.')
    expect(quietNote(density)).toEqual(density)
    const sameDensity = b('Rails. Checked in the simulator: with these in place the busiest spot reaches 0.7 people per m², against 0.7 without.')
    expect(quietNote(sameDensity).reason).toBe('Rails.')
  })
})
