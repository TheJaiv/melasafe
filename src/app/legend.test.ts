import { describe, expect, it } from 'vitest'
import { exampleTemple, pushkarTemple } from '../shared/examples'
import type { Layout } from '../shared/types'
import { gateRoles, shortLabel, spawnNames, spawnTags, targetNames } from './legend'

describe('shortLabel', () => {
  it('drops the note in brackets', () => {
    expect(shortLabel('From the ghats (Brahma Temple Road, no cars)')).toBe('From the ghats')
    expect(shortLabel('From the market')).toBe('From the market')
  })
})

describe('spawnTags', () => {
  it('lists where people come from, with the point and a short name', () => {
    const tags = spawnTags(pushkarTemple)
    expect(tags.map((t) => t.label)).toEqual(['From the ghats', 'From the market', 'From the parking ground'])
    expect(tags[0].p).toEqual({ x: 130, y: 17 })
  })

  it('names unlabelled points', () => {
    const layout: Layout = { ...exampleTemple, elements: [{ id: 's9', kind: 'spawn', points: [{ x: 1, y: 2 }] }] }
    expect(spawnTags(layout)[0].label).toBe('People come from here')
  })
})

describe('gateRoles', () => {
  it('says gates are for going in and out unless set otherwise', () => {
    expect(gateRoles(pushkarTemple)).toEqual({ both: 1, entry: 0, exit: 0 })
    const split: Layout = {
      ...exampleTemple,
      elements: [
        { id: 'a', kind: 'gate', role: 'entry', points: [] },
        { id: 'b', kind: 'gate', role: 'exit', points: [] },
        { id: 'c', kind: 'gate', points: [] },
      ],
    }
    expect(gateRoles(split)).toEqual({ both: 1, entry: 1, exit: 1 })
  })
})

describe('targetNames', () => {
  it('lists each place once and skips the simulator-only mask shapes', () => {
    const t = (id: string, label: string) => ({ id, kind: 'target' as const, points: [{ x: 0, y: 0 }], label })
    const layout: Layout = {
      ...exampleTemple,
      elements: [t('a', 'Inside the stadium grounds'), t('b', 'Inside the stadium grounds (stand B)'), t('mask-1', 'Hidden'), t('c', 'Sanctum')],
    }
    expect(targetNames(layout)).toEqual(['Inside the stadium grounds', 'Sanctum'])
  })
})

describe('the share of arrivals on the map tags (A35)', () => {
  it('shows percentages only when the points do not all get the same', () => {
    expect(spawnTags(pushkarTemple).some((t) => t.part)).toBe(false)
    const first = pushkarTemple.elements.find((e) => e.kind === 'spawn')!
    const tags = spawnTags({ ...pushkarTemple, elements: pushkarTemple.elements.map((e) => (e.id === first.id ? { ...e, share: 8 } : e)) })
    const others = tags.length - 1
    expect(tags.find((t) => t.id === first.id)!.part).toBe(`${Math.round((8 / (8 + others)) * 100)}%`)
  })
})

describe('spawnNames', () => {
  it('names each place people come from once', () => {
    const s = (id: string, label: string) => ({ id, kind: 'spawn' as const, points: [{ x: 0, y: 0 }], label })
    const layout: Layout = { ...exampleTemple, elements: [s('a', 'Cubbon Park metro'), s('b', 'Cubbon Park metro'), s('c', 'MG Road (bus)')] }
    expect(spawnNames(layout)).toEqual(['Cubbon Park metro', 'MG Road'])
  })
})
