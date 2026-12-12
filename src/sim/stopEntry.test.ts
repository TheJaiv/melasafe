import { describe, expect, it } from 'vitest'
import { volunteerCards } from '../app/printText'
import { clockAt } from '../app/scenario'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import { elphinstoneHeldWider, elphinstoneMorning } from '../shared/backtest'
import { newYearEvening, shantiVihar } from '../shared/society'
import { DEFAULT_SIM_OPTIONS, type EventPlan, type SafetyPlan, type SimResult } from '../shared/types'
import { planPosts } from './barricades'
import { runSimulation } from './engine'
import { expectedPeople } from './safeLimit'
import { clockWords, stopEntryChecks } from './stopEntry'

const all = { onFoot: 1, byVehicle: 1 }
const evening = { ...exampleEveningRush, startClock: '18:00', arrivalStartMin: 0, arrivalEndMin: 60 }

describe('stop-entry numbers (A30)', () => {
  it('counts the safe crowd by each check time, up to all of it at the last', () => {
    const checks = stopEntryChecks(evening, 1600, all)
    expect(checks.map((c) => c.byClock)).toEqual(['6:15 PM', '6:30 PM', '6:45 PM', '7:00 PM'])
    const people = checks.map((c) => c.people)
    expect(people).toEqual([...people].sort((a, b) => a - b))
    expect(people.at(-1)).toBeCloseTo(1600, -1)
    for (const p of people) expect(p % 10).toBe(0)
  })

  it('gives a gate its share, rounds to 50 for a big event, and 3 checks for a short rush', () => {
    const half = stopEntryChecks(evening, 8000, { onFoot: 0.5, byVehicle: 0.5 })
    expect(half.at(-1)!.people).toBe(4000)
    for (const c of half) expect(c.people % 50).toBe(0)
    expect(stopEntryChecks({ ...evening, arrivalEndMin: 10 }, 1600, all)).toHaveLength(3)
    expect(stopEntryChecks({ ...evening, arrivalEndMin: 240 }, 1600, all)).toHaveLength(5)
  })

  it('says nothing when everyone is leaving, or there is no safe crowd', () => {
    expect(stopEntryChecks({ ...evening, mode: 'exit-all' }, 1600, all)).toEqual([])
    expect(stopEntryChecks(evening, 0, all)).toEqual([])
    expect(stopEntryChecks(evening, 1600, { onFoot: 0, byVehicle: 0 })).toEqual([])
    expect(stopEntryChecks({ ...evening, walkers: 0, cars: 0, twoWheelers: 0 }, 1600, all)).toEqual([])
  })

  it('leaves out of a gate\'s count the people who never walk through it', () => {
    const both = stopEntryChecks(evening, 1600, all).at(-1)!.people
    const footOnly = stopEntryChecks(evening, 1600, { onFoot: 1, byVehicle: 0 }).at(-1)!.people
    expect(footOnly).toBeLessThan(both)
    expect(stopEntryChecks({ ...evening, cars: 0, twoWheelers: 0 }, 1600, { onFoot: 0.2, byVehicle: 0 }).at(-1)!.people).toBe(320)
  })

  it('gives no numbers on the back-tests', () => {
    for (const scenario of [elphinstoneMorning, elphinstoneHeldWider]) expect(stopEntryChecks(scenario, 1300, all)).toEqual([])
  })

  it('counts at Shanti Vihar\'s side gate only the guests who walk in there', () => {
    const run = runSimulation(shantiVihar, { ...newYearEvening, durationMin: 10 }, { ...DEFAULT_SIM_OPTIONS, fast: true })
    const gated = planPosts(shantiVihar, run, [], [], newYearEvening, 3400).filter((p) => p.stopEntry)
    expect(gated).toHaveLength(1)
    // One of the five start points is outside the side gate; residents and drivers are already inside.
    const walkers = 3400 * (newYearEvening.walkers / expectedPeople(newYearEvening))
    expect(Math.abs(gated[0].stopEntry!.at(-1)!.people - walkers / 5)).toBeLessThanOrEqual(10)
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
    for (const p of gated) expect(p.stopEntry!.at(-1)!.people).toBeLessThanOrEqual(1600)
  })

  it('prints the rule and a line to count on, in the language of the plan', () => {
    const plan: EventPlan = { verdict: 'safe', expectedPeople: 1200, safeLimit: 1200, overflowCars: 0, parking: [], signs: [], barricades: [], timeline: [], posts: [{ id: 'V1', p: { x: 0, y: 0 }, people: 2, duty: 'Keep the gate clear', stopEntry: [{ byClock: '6:00 PM', people: 1200 }] }] }
    const card = (safety?: SafetyPlan) => volunteerCards(plan, exampleTemple, evening, safety)[0].stop!
    expect(card().rule).toMatch(/close for 5 minutes/)
    expect(card().lines).toEqual(['By 6:00 PM: 1,200. Counted:'])
    expect(card({ language: 'hi', postCards: [] } as unknown as SafetyPlan).lines).toEqual(['6:00 PM तक: 1,200। गिनती:'])
    expect(volunteerCards({ ...plan, posts: [{ ...plan.posts[0], stopEntry: undefined }] }, exampleTemple, evening)[0].stop).toBeUndefined()
  })
})
