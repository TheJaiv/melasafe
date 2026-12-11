import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple } from './examples'

describe('example temple layout', () => {
  it('has unique element ids', () => {
    const ids = exampleTemple.elements.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('points every road segment at real nodes', () => {
    const nodes = new Set(exampleTemple.roads.nodes.map((n) => n.id))
    for (const s of exampleTemple.roads.segments) {
      expect(nodes.has(s.from)).toBe(true)
      expect(nodes.has(s.to)).toBe(true)
    }
  })

  it('puts every dropoff on a real road', () => {
    const roads = new Set(exampleTemple.roads.segments.map((s) => s.id))
    for (const e of exampleTemple.elements.filter((e) => e.kind === 'dropoff')) {
      expect(roads.has(e.roadId ?? '')).toBe(true)
    }
  })

  it('has an arrival window inside the run', () => {
    expect(exampleEveningRush.arrivalEndMin).toBeLessThanOrEqual(exampleEveningRush.durationMin)
  })
})
