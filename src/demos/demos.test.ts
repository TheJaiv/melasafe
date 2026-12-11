import { describe, expect, it } from 'vitest'
import { normalizeScenario } from '../app/scenario'
import { DEMOS, findDemo } from './demos'

describe('demos', () => {
  it('has seven demos with their own ids, the society first', () => {
    expect(DEMOS).toHaveLength(7)
    expect(new Set(DEMOS.map((d) => d.id)).size).toBe(7)
    expect(DEMOS[0].id).toBe('society')
  })

  it('loads every venue with a gate, a target and a spawn', async () => {
    for (const d of DEMOS) {
      const layout = await d.load()
      const kinds = new Set(layout.elements.map((e) => e.kind))
      expect(kinds.has('gate') && kinds.has('target') && kinds.has('spawn'), d.id).toBe(true)
    }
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
