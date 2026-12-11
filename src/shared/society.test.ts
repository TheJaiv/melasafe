import { describe, expect, it } from 'vitest'
import { runSimulation } from '../sim/engine'
import { mulberry32 } from '../sim/rng'
import { createTraffic, stepTraffic } from '../sim/traffic'
import { newYearEvening, shantiVihar } from './society'
import { DEFAULT_SIM_OPTIONS } from './types'

const of = (kind: string) => shantiVihar.elements.filter((e) => e.kind === kind)

describe('Shanti Vihar society (C13)', () => {
  it('has the parts the task asks for', () => {
    const { min, max } = shantiVihar.walkArea
    expect(max.x - min.x).toBeLessThanOrEqual(300)
    expect(max.y - min.y).toBeLessThanOrEqual(300)
    expect(of('stall').map((e) => e.label)).toEqual(expect.arrayContaining(['Tower A', 'Tower B', 'Tower C', 'Tower D', 'Clubhouse', 'Stage']))
    expect(of('target').map((e) => e.label)).toEqual(['Event lawn'])
    expect(of('gate').map((e) => [e.width, e.role])).toEqual([
      [6, 'both'],
      [3, 'both'],
    ])
    expect(of('parking').map((e) => e.capacity)).toEqual([30, 40])
    expect(of('spawn')).toHaveLength(5)
    expect(shantiVihar.roads.nodes.filter((n) => n.edge)).toHaveLength(2)
    expect(newYearEvening.cars).toBeGreaterThan(30 + 40)
  })

  it('runs with no warnings: every spawn reaches the lawn and every car reaches a stop', () => {
    const result = runSimulation(shantiVihar, newYearEvening, { ...DEFAULT_SIM_OPTIONS, fast: true })
    expect(result.warnings ?? []).toEqual([])
    expect(result.metrics.peakDensity).toBeGreaterThan(0)
  })

  it('fills at least one parking lot', () => {
    const traffic = createTraffic(shantiVihar.roads, shantiVihar, newYearEvening, mulberry32(newYearEvening.seed ^ 0x9e3779b9))
    for (let t = 0; t < newYearEvening.durationMin * 60; t++) stepTraffic(traffic, 1, new Set())
    const lots = traffic.stops.filter((s) => s.kind === 'parking')
    expect(lots).toHaveLength(2)
    // Full = no room for one more car (two-wheelers take 0.3 of a space, so a little can be left).
    expect(lots.some((s) => s.free < 1)).toBe(true)
  })
})
