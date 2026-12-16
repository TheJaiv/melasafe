import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from '../shared/examples'
import { pickKey, trainedPicks } from './trainedPicks'

describe('pickKey (C20)', () => {
  it('is the same for the same layout and scenario, whatever the key order', () => {
    const reordered = Object.fromEntries(Object.entries(exampleTemple).reverse()) as typeof exampleTemple
    expect(pickKey(reordered, exampleEveningRush)).toBe(pickKey(exampleTemple, exampleEveningRush))
    expect(pickKey(exampleTemple, exampleEveningRush)).toMatch(/^[0-9a-f]{14}$/)
  })

  it('changes when the demo is edited', () => {
    expect(pickKey(exampleTemple, { ...exampleEveningRush, walkers: exampleEveningRush.walkers + 1 })).not.toBe(
      pickKey(exampleTemple, exampleEveningRush),
    )
  })
})

describe('trainedPicks.json (C20)', () => {
  it('has a matched fix exactly when a pick is valid, and a short why', () => {
    for (const pick of Object.values(trainedPicks.picks)) {
      expect(pick.valid).toBe(pick.fix !== null)
      expect(pick.why.length).toBeLessThanOrEqual(200)
      expect(pick.key).toMatch(/^[0-9a-f]{14}$/)
    }
  })
})
