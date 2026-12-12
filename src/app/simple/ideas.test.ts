import { describe, expect, it } from 'vitest'
import { pushkarTemple } from '../../shared/examples'
import { expectedPeople } from '../../sim/safeLimit'
import { placeAt } from '../newPlace'
import { ownIdeas } from './ideas'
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
    const [cap] = ownIdeas(drawn, scenario, 2049)
    expect(expectedPeople(cap.scenario!)).toBe(2000)
    expect(cap.fix.description).toContain('no more than 2,000 people')
    expect(cap.layout).toBe(drawn)
  })

  it('offers nothing it cannot back: no queue, no limit, or already under the limit', () => {
    expect(ownIdeas(drawn, scenario, null)).toEqual([])
    expect(ownIdeas(drawn, scenario, 20000)).toEqual([])
    expect(ownIdeas(drawn, scenario, 0)).toEqual([])
  })
})
