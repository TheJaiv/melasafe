import { describe, expect, it } from 'vitest'
import { exampleEveningRush } from '../shared/examples'
import { createCrowd, crowdFields, GOAL_EXIT, GOAL_TARGET, stepCrowd } from './crowd'
import { unreachable } from './field'
import { generateVenue, type VenueParams } from './generate'
import { buildGrid, cellAt } from './grid'
import { mulberry32 } from './rng'

const TEMPLATES = ['temple-compound', 'mela-ground', 'lane-pandal', 'ghat'] as const
const PATTERNS = ['single-road', 'crossroads', 'grid'] as const
const typical: VenueParams = { template: 'temple-compound', gates: 2, gateWidthM: 4, stalls: 8, roadPattern: 'crossroads', parkingLots: 1 }

/** A spread of settings, including silly ones. */
function paramsFor(seed: number): VenueParams {
  const rng = mulberry32(seed * 7919)
  const upTo = (n: number) => Math.floor(rng() * (n + 1))
  return {
    template: TEMPLATES[seed % 4],
    gates: upTo(6),
    gateWidthM: 1 + upTo(12),
    stalls: upTo(40),
    roadPattern: PATTERNS[seed % 3],
    parkingLots: upTo(3),
  }
}
const seeds = Array.from({ length: 200 }, (_, i) => i)
const venues = seeds.map((seed) => ({ params: paramsFor(seed), layout: generateVenue(paramsFor(seed), seed) }))

describe('generateVenue', { timeout: 60_000 }, () => {
  it('lets everyone in and out, for 200 seeds', () => {
    for (const { layout } of venues) {
      const grid = buildGrid(layout, 1)
      const fields = crowdFields(grid)
      const dropoffs = layout.elements.filter((e) => e.kind === 'dropoff').map((e) => cellAt(grid, e.points[0]))
      expect(grid.spawnCells.length).toBeGreaterThan(0)
      expect(grid.targetCells.length).toBeGreaterThan(0)
      expect(dropoffs).not.toContain(-1)
      expect(unreachable(grid, fields[GOAL_TARGET], [...grid.spawnCells, ...dropoffs])).toEqual([])
      expect(unreachable(grid, fields[GOAL_EXIT], grid.targetCells)).toEqual([])
    }
  })

  it('gives the same layout for the same params and seed', () => {
    expect(generateVenue(typical, 5)).toEqual(generateVenue(typical, 5))
    expect(generateVenue(typical, 5)).not.toEqual(generateVenue(typical, 6))
  })

  it('follows the params', () => {
    for (const { params, layout } of venues) {
      const count = (kind: string) => layout.elements.filter((e) => e.kind === kind).length
      expect(count('gate')).toBe(Math.max(1, params.gates))
      expect(count('parking')).toBe(params.parkingLots)
      expect(count('stall')).toBeLessThanOrEqual(params.stalls)
    }
    const { elements } = generateVenue(typical, 5)
    expect(elements.filter((e) => e.kind === 'stall')).toHaveLength(8)
    expect(elements.filter((e) => e.kind === 'gate').map((e) => e.width)).toEqual([4, 4])
  })

  it('gives every element its own id and puts drop-offs on a real road', () => {
    for (const { layout } of venues) {
      const ids = layout.elements.map((e) => e.id)
      expect(new Set(ids).size).toBe(ids.length)
      const roadIds = layout.roads.segments.map((s) => s.id)
      for (const e of layout.elements) if (e.kind === 'dropoff') expect(roadIds).toContain(e.roadId)
    }
  })

  it('always keeps a way in and a way out', () => {
    for (const { layout } of venues) {
      const roles = layout.elements.filter((e) => e.kind === 'gate').map((e) => e.role)
      expect(roles.some((r) => r !== 'exit')).toBe(true)
      expect(roles.some((r) => r !== 'entry')).toBe(true)
    }
  })

  it.each(TEMPLATES)('works with the crowd simulation: %s', (template) => {
    const layout = generateVenue({ ...typical, template }, 3)
    const sc = { ...exampleEveningRush, mode: 'normal' as const, walkers: 100, arrivalEndMin: 5 }
    const grid = buildGrid(layout, 1)
    const crowd = createCrowd(grid, sc, mulberry32(1))
    const fields = crowdFields(grid)
    for (let t = 0; t < 1500; t += 0.5) {
      stepCrowd(crowd, grid, fields, 0.5)
    }
    expect(crowd.reached).toBe(100)
  })
})
