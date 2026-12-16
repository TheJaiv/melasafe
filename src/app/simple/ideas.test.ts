import { describe, expect, it } from 'vitest'
import { pushkarTemple } from '../../shared/examples'
import { expectedPeople } from '../../sim/safeLimit'
import { placeAt } from '../newPlace'
import { notAlreadyOffered, ownIdeas, spreadIdea } from './ideas'
import { simpleScenario, withDestination, withQueue, withWayIn } from './simple'

const empty = placeAt(pushkarTemple, { name: 'Ramlila Ground, Delhi', lat: 28.64, lng: 77.24 })
const drawn = withWayIn(withDestination(empty, { x: 0, y: 0 }), { x: 100, y: 0 }, false)
const scenario = simpleScenario(15000, 2, '18:00')

describe('ideas for a quick check that is not safe', () => {
  it('offers a faster way in when a queue is slower than the crowd arrives', () => {
    const [faster] = ownIdeas(withQueue(drawn, 40), scenario, null)
    const rate = faster.layout.elements.find((e) => e.kind === 'target')!.throughputPerMin!
    expect(rate).toBeGreaterThan(40)
    expect(faster.fix.description).toContain(`${rate} a minute instead of 40`)
    expect(faster.scenario).toBeUndefined()
  })

  it('does not ask to raise a queue rate the person did not give (the example states our assumption)', () => {
    expect(ownIdeas(withQueue(drawn, 40), scenario, null, false)).toEqual([])
  })

  it('offers a cap at the safe number, rounded down, once it is known', () => {
    const cap = ownIdeas(drawn, scenario, 2049).at(-1)!
    expect(expectedPeople(cap.scenario!)).toBe(2000)
    expect(cap.fix.description).toContain('no more than 2,000 people')
    expect(cap.layout).toBe(drawn)
  })

  it('offers nothing it cannot back: no queue, no limit, or already under the limit', () => {
    expect(ownIdeas(drawn, scenario, null)).toEqual([])
    expect(ownIdeas(drawn, scenario, 20000)).toEqual([])
    expect(ownIdeas(drawn, scenario, 0)).toEqual([])
  })

  it('offers the staggered entry and the holding pen of the Full planner, not only fewer people (B48)', () => {
    const own = ownIdeas(withQueue(drawn, 40), scenario, 5000)
    expect(own.map((o) => o.fix.kind)).toEqual(['meter-entry', 'stagger-arrivals', 'holding-area', 'holding-area'])
    const [, stagger, pen] = own
    expect(expectedPeople(stagger.scenario!)).toBe(15000)
    expect(stagger.scenario!.arrivalEndMin).toBeGreaterThan(scenario.arrivalEndMin)
    expect(pen.scenario!.releaseBatch!.size).toBeGreaterThan(0)
    expect(expectedPeople(pen.scenario!)).toBe(15000)
  })

  it('does not list the same change twice when the search finds it too, in other words', () => {
    const own = ownIdeas(withQueue(drawn, 40), scenario, 5000)
    const other = { ...own[1], fix: { ...own[1].fix, description: 'Let people in over 3.5 hours' } }
    const exit = { ...own[0], fix: { ...own[0].fix, kind: 'add-exit' as const, description: 'Add an exit gate' } }
    expect(notAlreadyOffered(own, [other, own[2], exit])).toEqual([exit])
    // Only the cap is ours while the pen is not: the search's pen stays.
    expect(notAlreadyOffered([own[3]], [own[2]])).toEqual([own[2]])
  })

  it('spreads a crowded but safe crowd: over the same hours for a rush, over longer for an even flow, and nothing when it is not crowded', () => {
    expect(spreadIdea(drawn, scenario, 2.9)).toBeNull()
    const rush = spreadIdea(drawn, scenario, 3.4)!
    expect(rush.scenario).toMatchObject({ mode: 'normal', arrivalEndMin: 120, durationMin: scenario.durationMin })
    expect(rush.fix.description).toBe('Let people in steadily over the 2 hours, by time slots, instead of most of them within 24 minutes')
    expect(spreadIdea(drawn, { ...scenario, mode: 'normal' }, 3.6)!.scenario!.arrivalEndMin).toBe(180)
  })
})
