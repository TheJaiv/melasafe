import { describe, expect, it } from 'vitest'
import { normalizeScenario } from '../app/scenario'
import { DEMOS, findDemo, SHOWN_DEMOS } from './demos'

describe('demos', () => {
  it('has twelve demos with their own ids, the four back-test runs first, then the society', () => {
    expect(DEMOS).toHaveLength(12)
    expect(new Set(DEMOS.map((d) => d.id)).size).toBe(12)
    expect(DEMOS.slice(0, 5).map((d) => d.id)).toEqual(['backtest-elphinstone', 'backtest-elphinstone-wider', 'backtest-elphinstone-held', 'backtest-chinnaswamy', 'society'])
  })

  it('loads every venue with a gate, a target and a spawn (an everyone-leaves run starts on the target)', async () => {
    for (const d of DEMOS) {
      const layout = await d.load()
      const kinds = new Set(layout.elements.map((e) => e.kind))
      const spawnNeeded = d.scenario.mode !== 'exit-all'
      expect(kinds.has('gate') && kinds.has('target') && (kinds.has('spawn') || !spawnNeeded), d.id).toBe(true)
    }
  })

  it('lists no generated venues on /demos, but still opens one from an old link', () => {
    expect(SHOWN_DEMOS.some((d) => d.kind === 'generated')).toBe(false)
    expect(SHOWN_DEMOS).toHaveLength(DEMOS.filter((d) => d.kind !== 'generated').length)
    expect(SHOWN_DEMOS.length).toBeLessThan(DEMOS.length)
    const hidden = DEMOS.find((d) => d.kind === 'generated')!
    expect(findDemo(hidden.id)).toBe(hidden)
  })

  it('gives the same generated venue every time', async () => {
    const d = findDemo('ganga-aarti-ghat')!
    expect(await d.load()).toEqual(await d.load())
  })

  it('has scenarios the app accepts as they are', () => {
    for (const d of DEMOS) expect(normalizeScenario(d.scenario), d.id).toEqual(d.scenario)
  })

  it('finds demos by id and ignores unknown ones', () => {
    expect(findDemo('pushkar')?.title).toContain('Pushkar')
    expect(findDemo('nope')).toBeUndefined()
    expect(findDemo(null)).toBeUndefined()
  })
})
