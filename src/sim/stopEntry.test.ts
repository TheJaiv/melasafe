import { describe, expect, it } from 'vitest'
import { clockAt } from '../app/scenario'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import { DEFAULT_SIM_OPTIONS, type SimResult } from '../shared/types'
import { planPosts } from './barricades'
import { runSimulation } from './engine'
import { clockWords, stopEntryChecks } from './stopEntry'

const evening = { ...exampleEveningRush, startClock: '18:00', arrivalStartMin: 0, arrivalEndMin: 60 }

describe('stop-entry numbers (A30)', () => {
  it('counts the safe crowd by each check time, up to all of it at the last', () => {
    const checks = stopEntryChecks(evening, 1600, 1)
    expect(checks.map((c) => c.byClock)).toEqual(['6:15 PM', '6:30 PM', '6:45 PM', '7:00 PM'])
    const people = checks.map((c) => c.people)
    expect(people).toEqual([...people].sort((a, b) => a - b))
    expect(people.at(-1)).toBeCloseTo(1600, -1)
    for (const p of people) expect(p % 10).toBe(0)
  })

  it('gives a gate its share, rounds to 50 for a big event, and 3 checks for a short rush', () => {
    const half = stopEntryChecks(evening, 8000, 0.5)
    expect(half.at(-1)!.people).toBe(4000)
    for (const c of half) expect(c.people % 50).toBe(0)
    expect(stopEntryChecks({ ...evening, arrivalEndMin: 10 }, 1600, 1)).toHaveLength(3)
    expect(stopEntryChecks({ ...evening, arrivalEndMin: 240 }, 1600, 1)).toHaveLength(5)
  })

  it('says nothing when everyone is leaving, or there is no safe crowd', () => {
    expect(stopEntryChecks({ ...evening, mode: 'exit-all' }, 1600, 1)).toEqual([])
    expect(stopEntryChecks(evening, 0, 1)).toEqual([])
    expect(stopEntryChecks(evening, 1600, 0)).toEqual([])
    expect(stopEntryChecks({ ...evening, walkers: 0, cars: 0, twoWheelers: 0 }, 1600, 1)).toEqual([])
  })

  it('writes clock times as the app does', () => {
    for (const [start, at] of [['18:00', 0], ['05:00', 51], ['23:30', 45], [undefined, 75], ['12:00', 0]] as const) {
      expect(clockWords(start, at)).toBe(clockAt(start, at))
    }
  })

  it('goes on the gate posts only, and only once the safe limit is known', () => {
    const run: SimResult = runSimulation(exampleTemple, { ...evening, walkers: 300, durationMin: 10 }, { ...DEFAULT_SIM_OPTIONS, fast: true })
    expect(planPosts(exampleTemple, run, [], [], evening).some((p) => p.stopEntry)).toBe(false)
    const posts = planPosts(exampleTemple, run, [], [], evening, 1600)
    const gated = posts.filter((p) => p.stopEntry)
    expect(gated.length).toBeGreaterThan(0)
    for (const p of gated) expect(p.duty).toMatch(/gate/i)
    // The gates' last counts add up to the safe crowd, near enough.
    const total = gated.reduce((sum, p) => sum + p.stopEntry!.at(-1)!.people, 0)
    expect(Math.abs(total - 1600)).toBeLessThanOrEqual(10 * gated.length)
  })
})
