import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import type { AdviseRequest, Metrics } from '../shared/types'
import { adviseRequest, localPlan, modelLabel, parsePlan } from './plan'

const before: Metrics = {
  peakDensity: 6.2,
  peakDensityAt: { x: 3, y: 15 },
  peakDensityAtSec: 1500,
  minutesAboveDanger: 12,
  maxJamLengthM: 400,
  avgCarDelayMin: 5,
  timeToClearMin: 80,
}

const req: AdviseRequest = { layout: exampleTemple, scenario: exampleEveningRush, before, language: 'en' }

describe('adviseRequest', () => {
  it('sends the layout, scenario and metrics, and the fix only when both fix and after are given', () => {
    const r = adviseRequest(exampleTemple, exampleEveningRush, before, 'hi')
    expect(r).toEqual({ layout: exampleTemple, scenario: exampleEveningRush, before, language: 'hi' })
    const fix = { kind: 'add-exit' as const, targetId: 'w', params: {}, description: 'Add an exit' }
    const withFix = adviseRequest(exampleTemple, exampleEveningRush, before, 'en', { fix, after: { ...before, peakDensity: 4 } })
    expect(withFix.fix).toBe(fix)
    expect(withFix.after?.peakDensity).toBe(4)
  })
})

describe('parsePlan', () => {
  const good = {
    language: 'hi',
    summary: 'सार',
    changes: ['a', 'b'],
    volunteerSpots: [{ p: { x: 1, y: 2 }, note: 'n' }],
    announcements: ['x'],
    model: 'adaption:gemma-4-31b-it',
  }

  it('accepts a SafetyPlan', () => {
    expect(parsePlan(good)).toEqual(good)
  })

  it('drops bad spots and non-text lines instead of failing', () => {
    const p = parsePlan({ ...good, changes: ['ok', 5, ''], volunteerSpots: [{ p: { x: 'a', y: 1 }, note: 'x' }, good.volunteerSpots[0]] })
    expect(p?.changes).toEqual(['ok'])
    expect(p?.volunteerSpots).toHaveLength(1)
  })

  it('rejects a reply without a summary', () => {
    expect(parsePlan({ ...good, summary: '' })).toBeNull()
    expect(parsePlan({ error: 'boom' })).toBeNull()
    expect(parsePlan(null)).toBeNull()
  })
})

describe('localPlan', () => {
  it('writes an English plan from the numbers, with the busiest spot first', () => {
    const p = localPlan(req)
    expect(p.language).toBe('en')
    expect(p.model).toBe('local')
    expect(p.summary).toContain('6.2')
    expect(p.volunteerSpots[0].p).toEqual(before.peakDensityAt)
    expect(p.changes.length).toBeGreaterThan(1)
    expect(p.announcements.length).toBeGreaterThan(1)
  })

  it('writes Hindi', () => {
    const p = localPlan({ ...req, language: 'hi' })
    expect(p.language).toBe('hi')
    expect(p.summary).toMatch(/[ऀ-ॿ]/)
    expect(p.announcements.join(' ')).toMatch(/[ऀ-ॿ]/)
  })

  it('falls back to English for languages it has no template for', () => {
    expect(localPlan({ ...req, language: 'ta' }).language).toBe('en')
  })

  it('mentions the tested fix', () => {
    const fix = { kind: 'add-exit' as const, targetId: 'w', params: {}, description: 'Add an exit gate on the south wall' }
    const p = localPlan({ ...req, fix, after: { ...before, minutesAboveDanger: 6 } })
    expect(p.changes[0]).toContain('Add an exit gate on the south wall')
  })
})

describe('modelLabel', () => {
  it('names the model, or says it is a template', () => {
    expect(modelLabel('adaption:gemma-4-31b-it')).toBe('gemma-4-31b-it (Adaption)')
    expect(modelLabel('fallback')).toMatch(/template/i)
    expect(modelLabel('local')).toMatch(/template/i)
    expect(modelLabel('melasafe-advisor-v1')).toBe('melasafe-advisor-v1')
  })
})
