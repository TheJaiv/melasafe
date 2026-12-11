import type { Frame, Layout, Scenario, SimResult } from '../shared/types'

// A fake simulation so the app lane can build playback, colours and the score
// card before the real engine exists. Dots walk in straight lines from the
// first spawn point to the first gate. Replaced by `simulate` from ./index.

export function mockSimulate(layout: Layout, scenario: Scenario): SimResult {
  const spawn = layout.elements.find((e) => e.kind === 'spawn')?.points[0] ?? { x: 0, y: 0 }
  const gate = layout.elements.find((e) => e.kind === 'gate')?.points[0] ?? { x: 0, y: 0 }
  const n = Math.min(scenario.walkers, 500)
  const frames: Frame[] = []
  for (let f = 0; f <= 60; f++) {
    const people = new Float32Array(n * 2)
    const peopleDensity = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const progress = Math.min(1, Math.max(0, f / 60 - i / n / 2))
      people[i * 2] = spawn.x + (gate.x - spawn.x) * progress + ((i % 7) - 3)
      people[i * 2 + 1] = spawn.y + (gate.y - spawn.y) * progress + ((i % 5) - 2)
      peopleDensity[i] = progress > 0.9 ? 6 : progress > 0.6 ? 4 : 1
    }
    frames.push({ tSec: f * 60, people, cars: new Float32Array(0), peopleDensity, roadLoad: {} })
  }
  return {
    metrics: {
      peakDensity: 6,
      peakDensityAt: gate,
      peakDensityAtSec: 2400,
      minutesAboveDanger: 12,
      maxJamLengthM: 400,
      avgCarDelayMin: 9,
      timeToClearMin: 75,
    },
    frames,
  }
}
