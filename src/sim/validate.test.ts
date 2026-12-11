import { describe, expect, it } from 'vitest'
import { bottleneckFlow, corridorSpeed, RECORDED, weidmannSpeed } from './validate'

// A24: our numbers against published experiments are in public/validation.json (npx tsx scripts/validate.ts).
// These tests fail when a change moves our numbers more than 15% from what A24 recorded. If the move is
// meant (a fix to the crowd model), rerun the script, update RECORDED in validate.ts, and say so in DECISIONS.md.

const within15 = (ours: number, recorded: number) => Math.abs(ours - recorded) / recorded <= 0.15

describe('validation against published experiments (A24)', () => {
  it('Weidmann formula matches its published shape', () => {
    expect(weidmannSpeed(0.0001)).toBeCloseTo(1.34, 2)
    expect(weidmannSpeed(5.4)).toBeCloseTo(0, 6)
    expect(weidmannSpeed(1)).toBeCloseTo(1.058, 3)
  })

  it.each(Object.entries(RECORDED.specificFlow))('bottleneck flow through %s m stays within 15%% of the recorded value', (width, recorded) => {
    const { specificFlow } = bottleneckFlow(Number(width))
    expect(within15(specificFlow, recorded), `${specificFlow} vs ${recorded}`).toBe(true)
  })

  it.each(Object.entries(RECORDED.speed))('walking speed at %s people/m² stays within 15%% of the recorded value', (density, recorded) => {
    const { speed } = corridorSpeed(Number(density))
    expect(within15(speed, recorded), `${speed} vs ${recorded}`).toBe(true)
  })
})
