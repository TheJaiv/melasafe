import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple, kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { Layout, PlanBarricade, Scenario } from '../shared/types'
import { verifyBarricades } from './barricades'
import { runSimulation } from './engine'
import { buildEventPlan } from './eventPlan'
import { busiestArrivals, peakPerMin } from './flow'
import { planSigns } from './signs'

// Whole events, run once and shared: some laptops are 5 times slower than others.
const FULL = { cellSize: 1, dtSec: 0.5, frameEverySec: 10, fast: false }

describe('plan sizing (A28)', { timeout: 300_000 }, () => {
  const society = runSimulation(shantiVihar, newYearEvening, FULL)
  const pushkar = runSimulation(pushkarTemple, kartikPurnimaMorning, FULL)
  const small = buildEventPlan(shantiVihar, newYearEvening, society, { safeLimit: 3436, safeLimitRange: { low: 3200, high: 3600 } })
  const big = buildEventPlan(pushkarTemple, kartikPurnimaMorning, pushkar, { safeLimit: 1733, safeLimitRange: { low: 1500, high: 1900 } })
  const volunteers = (plan: typeof small) => plan.posts.reduce((sum, p) => sum + p.people, 0)

  it('puts the safe-limit range and a reason on both plans', () => {
    expect(small.safeLimitRange).toEqual({ low: 3200, high: 3600 })
    expect(big.safeLimitRange).toEqual({ low: 1500, high: 1900 })
    expect(small.limitBecause).toBeTruthy()
    expect(big.limitBecause).toBeTruthy()
    expect(buildEventPlan(shantiVihar, newYearEvening, society).safeLimitRange).toBeUndefined()
  })

  it('says the sanctum rate is an assumption when the sanctum sets the limit', () => {
    expect(big.limitBecause).toMatch(/Sanctum/i)
    expect(big.limitBecause).toContain('40 a minute (our assumption)')
    expect(big.limitBecause).toMatch(/^At the peak about \d+ people a minute reach/)
  })

  it('names the gate and its two numbers when a gate is the tightest', () => {
    const narrow: Layout = { ...exampleTemple, elements: exampleTemple.elements.map((e) => (e.kind === 'gate' ? { ...e, width: 1.5 } : e)) }
    const result = runSimulation(narrow, exampleEveningRush, { ...FULL, fast: true })
    const text = buildEventPlan(narrow, exampleEveningRush, result).limitBecause!
    expect(text).toMatch(/1\.5 m wide: about 123 people a minute \(the Green Guide rate\), against \d+ arriving at the peak/)
  })

  it('has fewer banners for the society party than before (14), and no more than the venue needs', () => {
    expect(small.signs.length).toBeLessThan(14)
    expect(small.signs.length).toBeLessThan(planSigns(shantiVihar, society).length) // fewer than with no size given
    expect(small.signs.filter((s) => s.audience === 'walk').length).toBeLessThanOrEqual(6)
    expect(big.signs.length).toBeGreaterThanOrEqual(small.signs.length)
  })

  it('shares one drive banner between lots at the same turn', () => {
    const drive = planSigns(shantiVihar, society, { people: 920 }).filter((s) => s.audience === 'drive')
    expect(drive.map((s) => s.label)).toContain('Parking A and B')
    // No two banners say the same about one junction and arrow.
    const key = (s: (typeof drive)[number]) => `${s.p.x},${s.p.y}:${s.arrow}:${s.kind}`
    expect(new Set(drive.map(key)).size).toBe(drive.length)
  })

  it('sizes the volunteers by flow: the mela needs more than the party, and each post says its rule', () => {
    expect(volunteers(big)).toBeGreaterThan(volunteers(small))
    expect(volunteers(small)).toBeLessThanOrEqual(7)
    const gate = big.posts.find((p) => p.duty.startsWith('Keep the gate clear'))!
    expect(gate.duty).toMatch(/one person per 30 a minute is our rule of thumb/)
    expect(gate.people).toBeGreaterThanOrEqual(3)
  })

  it('has fewer crossing barricades for the party than the 8 it had', () => {
    expect(small.barricades.filter((b) => b.kind === 'crossing').length).toBeLessThanOrEqual(4)
  })

  it('finds the busiest 5 minutes', () => {
    const s: Scenario = { ...newYearEvening, walkers: 600, cars: 0, twoWheelers: 0, arrivalStartMin: 0, arrivalEndMin: 60 }
    expect(peakPerMin(s)).toBeGreaterThanOrEqual(10)
    expect(busiestArrivals({ ...s, walkers: 0, cars: 0 })).toBeNull()
  })
})

describe('verifyBarricades', { timeout: 300_000 }, () => {
  const gate = exampleTemple.elements.find((e) => e.kind === 'gate')!
  const g = gate.points[0]
  // A wall across the only gate; and a short one in a far corner that changes nothing.
  const across: PlanBarricade = { id: 'B1', kind: 'split', reason: 'Across the gate', points: [{ x: g.x - 15, y: g.y + 1 }, { x: g.x + 15, y: g.y + 1 }] }
  const corner: PlanBarricade = { id: 'B2', kind: 'queue', reason: 'Far corner', points: [{ x: exampleTemple.walkArea.max.x - 3, y: exampleTemple.walkArea.max.y - 3 }, { x: exampleTemple.walkArea.max.x - 2, y: exampleTemple.walkArea.max.y - 3 }] }
  const crowd: Scenario = { ...exampleEveningRush, walkers: 2500, cars: 0, twoWheelers: 0, durationMin: 45 }

  it('drops a kind that makes the run worse and keeps one that does not, saying what the run showed', () => {
    const kept = verifyBarricades(exampleTemple, crowd, [across, corner])
    expect(kept.map((b) => b.kind)).toEqual(['queue'])
    expect(kept[0].id).toBe('B1')
    expect(kept[0].reason).toMatch(/^Far corner Checked in the simulator: with these in place the crowd spends \d+ minutes? at crush risk, against \d+ minutes? without\.$/)
  })

  it('leaves barricades from Fix it alone and returns the list as it is when there is nothing to check', () => {
    const block: PlanBarricade = { id: 'B1', kind: 'block', reason: 'From Fix it', points: across.points }
    expect(verifyBarricades(exampleTemple, crowd, [block])).toEqual([block])
    expect(verifyBarricades(exampleTemple, crowd, [])).toEqual([])
  })
})
