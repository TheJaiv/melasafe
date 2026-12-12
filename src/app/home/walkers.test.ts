import { describe, expect, it } from 'vitest'
import { CRUSHED, GATE, newScene, step } from './walkers'

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

describe('the front page crowd', () => {
  const s = newScene(700, 560, seeded(7))
  let through = 0
  let worst = 0
  for (let i = 0; i < 1500; i++) {
    const before = s.walkers.filter((p) => p.through).length
    step(s)
    if (s.walkers.filter((p) => p.through).length > before) through++
    if (i > 300) worst = Math.max(worst, s.walkers.filter((p) => p.near >= CRUSHED).length)
  }

  it('walks people through the gate to the event', () => {
    expect(through).toBeGreaterThan(100)
  })

  it('packs them at the gate', () => {
    expect(worst).toBeGreaterThan(5)
  })

  it('keeps the queue on its side of the wall', () => {
    expect(s.walkers.every((p) => p.through || p.x >= GATE.x * s.w)).toBe(true)
  })
})
