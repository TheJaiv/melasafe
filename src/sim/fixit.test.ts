import { describe, expect, it } from 'vitest'
import { exampleEveningRush, exampleTemple, kartikPurnimaMorning, pushkarTemple } from '../shared/examples'
import type { Fix, Layout } from '../shared/types'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from './engine'
import { applyFix, applyHolding, applyStagger, candidateFixes, findBestFixes, holdingFix, meterFixes, shuttleFixes, staggerFix } from './fixit'
import { arrivalTimes } from './crowd'
import { buildGrid } from './grid'
import { expectedPeople } from './safeLimit'
import { generateVenue } from './generate'
import { score } from './score'

const gate = (layout: Layout) => layout.elements.find((e) => e.id === 'gate-main')!
const fixOf = (kind: Fix['kind']) => candidateFixes(exampleTemple).find((f) => f.kind === kind)!

describe('score', () => {
  const metrics = { peakDensity: 6, peakDensityAt: { x: 0, y: 0 }, peakDensityAtSec: 0, minutesAboveDanger: 10, maxJamLengthM: 400, avgCarDelayMin: 5, timeToClearMin: 60 }
  it('adds up crush time, peak density, queue length and time to clear', () => {
    expect(score(metrics)).toBeCloseTo(100 * 10 + 10 * 3 + 0.05 * 400 + 60)
  })
  it('does not reward a peak under 3', () => {
    expect(score({ ...metrics, peakDensity: 1 })).toBe(score({ ...metrics, peakDensity: 3 }))
  })
})

describe('applyFix', () => {
  it('doubles the width of a gate and leaves the input alone', () => {
    const before = structuredClone(exampleTemple)
    const fix = fixOf('widen-gate')
    const after = applyFix(exampleTemple, fix)
    expect(gate(after).width).toBe(8)
    expect(gate(exampleTemple).width).toBe(4)
    expect(exampleTemple).toEqual(before)
  })

  it('splits a gate into an entry and a second gate that is an exit', () => {
    const before = structuredClone(exampleTemple)
    const after = applyFix(exampleTemple, fixOf('split-entry-exit'))
    const gates = after.elements.filter((e) => e.kind === 'gate')
    expect(gates).toHaveLength(2)
    expect(gates.map((g) => g.role).sort()).toEqual(['entry', 'exit'])
    expect(exampleTemple).toEqual(before)
  })

  it('adds an exit in the wall, a barrier, and moves the drop-off and parking', () => {
    const exit = applyFix(exampleTemple, fixOf('add-exit')).elements.filter((e) => e.kind === 'gate')
    expect(exit).toHaveLength(2)
    expect(applyFix(exampleTemple, fixOf('add-barrier')).elements.filter((e) => e.kind === 'barrier')).toHaveLength(1)
    const moved = applyFix(exampleTemple, fixOf('move-dropoff')).elements.find((e) => e.kind === 'dropoff')!
    expect(moved.points[0]).not.toEqual({ x: 0, y: -40 })
    expect(moved.points[0].y).toBeCloseTo(-40)
    const lot = applyFix(exampleTemple, fixOf('move-parking')).elements.find((e) => e.kind === 'parking')!
    expect(lot.points[0]).not.toEqual({ x: 120, y: -60 })
  })

  it('makes a road one-way, in either direction, and closes a lane', () => {
    const forward = applyFix(exampleTemple, { kind: 'one-way-road', targetId: 'road-main-2', params: { reverse: 0 }, description: '' })
    const back = applyFix(exampleTemple, { kind: 'one-way-road', targetId: 'road-main-2', params: { reverse: 1 }, description: '' })
    const road = (l: Layout) => l.roads.segments.find((s) => s.id === 'road-main-2')!
    expect(road(forward)).toMatchObject({ oneway: true, from: 'n-a', to: 'n-b' })
    expect(road(back)).toMatchObject({ oneway: true, from: 'n-b', to: 'n-a' })
    expect(road(back).points[0]).toEqual({ x: 60, y: -40 })
    expect(exampleTemple.roads.segments.find((s) => s.id === 'road-main-2')!.oneway).toBe(false)
    const close = fixOf('close-lane')
    const closed = applyFix(exampleTemple, close).roads.segments.find((x) => x.id === close.targetId)!
    expect(closed.lanes).toBe(1)
  })
})

describe('candidateFixes', () => {
  it('gives about 20 changes at most, each with a plain description', () => {
    const fixes = candidateFixes(exampleTemple)
    expect(fixes.length).toBeGreaterThan(5)
    expect(fixes.length).toBeLessThanOrEqual(24)
    for (const fix of fixes) expect(fix.description.length).toBeGreaterThan(10)
  })

  it('offers a widening to twice and to four times the gate, but never past 20 m', () => {
    const widths = (layout: Layout) => candidateFixes(layout).filter((f) => f.kind === 'widen-gate').map((f) => f.params.to)
    expect(widths(exampleTemple)).toEqual([8, 16])
    const wide = { ...exampleTemple, elements: exampleTemple.elements.map((e) => (e.id === 'gate-main' ? { ...e, width: 6 } : e)) }
    expect(widths(wide)).toEqual([12]) // 24 m would be too wide
  })

  it('gives fixes that apply cleanly to generated venues', () => {
    for (const template of ['temple-compound', 'mela-ground', 'lane-pandal', 'ghat'] as const) {
      const venue = generateVenue({ template, gates: 2, gateWidthM: 4, stalls: 6, roadPattern: 'crossroads', parkingLots: 1 }, 5)
      for (const fix of candidateFixes(venue)) {
        const changed = applyFix(venue, fix)
        expect(changed).not.toBe(venue)
        for (const e of changed.elements) for (const p of e.points) expect(Number.isFinite(p.x + p.y)).toBe(true)
      }
    }
  })

  it('gives nothing to change on an empty layout', () => {
    expect(candidateFixes({ ...exampleTemple, elements: [], roads: { nodes: [], segments: [] } })).toEqual([])
  })
})

describe('findBestFixes', { timeout: 300_000 }, () => {
  it('finds a layout safer than the original for the example rush', () => {
    const fixes = findBestFixes(exampleTemple, exampleEveningRush)
    expect(fixes.length).toBeGreaterThan(0)
    expect(fixes.length).toBeLessThanOrEqual(3)
    const before = score(runSimulation(exampleTemple, exampleEveningRush, { ...DEFAULT_SIM_OPTIONS, fast: true }).metrics)
    expect(fixes[0].score).toBeLessThan(before)
    expect(fixes.map((f) => f.score)).toEqual([...fixes.map((f) => f.score)].sort((a, b) => a - b))
    expect(new Set(fixes.map((f) => f.fix.kind)).size).toBe(fixes.length)
    expect(fixes[0].layout).not.toEqual(exampleTemple)
    expect(score(fixes[0].metrics)).toBe(fixes[0].score)
  })
})

// A13: on the Pushkar demo Fix it should have a change that the full run marks safer.
// OPEN: the venue is saturated (5000 walkers, peak 8/m2). Before A21 the best single change found,
// reversing the one-way road, lowered the score by about 7% ("small"). Since A21 the sanctum lets in
// 40 people a minute (an assumption, DECISIONS.md), and the darshan queue in front of it dominates
// (about 99 min at crush risk): no road change helps any more. The levers are on the walking side:
// entry metering and holding areas (A23). This test holds the bar we have: the road change is still
// found, and it moves the score by less than 1% either way.
describe('Fix it on the Pushkar demo', { timeout: 300_000 }, () => {
  it('with darshan as a queue, reversing the one-way road makes no real difference (A23 is the lever)', () => {
    const road = candidateFixes(pushkarTemple).find((f) => f.kind === 'one-way-road' && f.targetId === 'r209816474-1' && f.params.reverse === 1)
    expect(road).toBeDefined()
    const full = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 600 }
    const before = runSimulation(pushkarTemple, kartikPurnimaMorning, full).metrics
    const after = runSimulation(applyFix(pushkarTemple, road!), kartikPurnimaMorning, full).metrics
    expect(Math.abs(score(after) - score(before)) / score(before)).toBeLessThan(0.01)
    expect(before.minutesAboveDanger).toBeGreaterThan(60)
  })
})

// A19: spread the arrivals. The layout cannot hold the sanctum crush (A13), so the fix changes the event.
describe('stagger arrivals', { timeout: 300_000 }, () => {
  it('keeps the people and spreads them evenly over a longer window, without touching the input', () => {
    const fix = staggerFix(pushkarTemple, kartikPurnimaMorning)
    expect(fix).toBeDefined()
    const before = structuredClone(kartikPurnimaMorning)
    const after = applyStagger(kartikPurnimaMorning, fix!)
    expect(kartikPurnimaMorning).toEqual(before)
    expect(expectedPeople(after)).toBe(expectedPeople(kartikPurnimaMorning))
    expect(after.mode).toBe('normal')
    const planned = kartikPurnimaMorning.arrivalEndMin - kartikPurnimaMorning.arrivalStartMin
    const window = after.arrivalEndMin - after.arrivalStartMin
    expect(window).toBeGreaterThan(planned)
    expect(window).toBeLessThanOrEqual(2 * planned)
    expect(after.durationMin - after.arrivalEndMin).toBe(kartikPurnimaMorning.durationMin - kartikPurnimaMorning.arrivalEndMin)
    expect(fix!.description).toMatch(/^Let people in over .* instead of a 24 minute rush$/)
    expect(applyFix(pushkarTemple, fix!)).toEqual(pushkarTemple)
  })

  it('suggests nothing when the event is already safe', () => {
    const calm = { ...kartikPurnimaMorning, walkers: 100, cars: 5, twoWheelers: 5 }
    expect(staggerFix(pushkarTemple, calm)).toBeUndefined()
  })

  it('on the Pushkar demo it cuts time at crush risk by at least 10% in the full run, and Fix it returns it with its scenario', { timeout: 300_000 }, () => {
    const fixes = findBestFixes(pushkarTemple, kartikPurnimaMorning)
    const stagger = fixes.find((f) => f.fix.kind === 'stagger-arrivals')
    expect(stagger?.scenario).toBeDefined()
    expect(stagger!.layout).toEqual(pushkarTemple)
    const full = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 600 }
    const before = runSimulation(pushkarTemple, kartikPurnimaMorning, full).metrics
    const after = runSimulation(pushkarTemple, stagger!.scenario!, full).metrics
    expect(after.minutesAboveDanger).toBeLessThanOrEqual(before.minutesAboveDanger * 0.9)
  })
})

// A23: fixes organisers can do on the day.
describe('operational fixes', { timeout: 300_000 }, () => {
  it('meter-entry caps the flow through a gate, and leaves the input alone', () => {
    const before = structuredClone(exampleTemple)
    const fixes = meterFixes(exampleTemple, 100) // a small safe limit asks for a slow gate
    expect(fixes.length).toBeGreaterThan(0)
    const metered = applyFix(exampleTemple, fixes[0])
    expect(exampleTemple).toEqual(before)
    const flow = (l: Layout) => [...buildGrid(l, 1).gateFlow.values()].reduce((a, b) => a + b, 0)
    expect(flow(exampleTemple)).toBeGreaterThan(flow(metered))
    expect(flow(metered) * 60).toBeCloseTo(Number(fixes[0].params.perMin), 5)
    expect(meterFixes(exampleTemple, 1e9)).toEqual([]) // the gate is already the slower one
  })

  it('holding-area lets the same people in by batches, ends the arrivals at the last batch, and sizes the pen', () => {
    const fix = holdingFix(pushkarTemple, kartikPurnimaMorning, 1733)
    expect(fix).toBeDefined()
    expect(fix!.description).toMatch(/pen of about \d+ m²/)
    const before = structuredClone(kartikPurnimaMorning)
    const after = applyHolding(kartikPurnimaMorning, fix!)
    expect(kartikPurnimaMorning).toEqual(before)
    expect(after.walkers).toBe(kartikPurnimaMorning.walkers)
    const { size, everyMin } = after.releaseBatch!
    const times = arrivalTimes(after, after.walkers, true)
    expect(times.filter((t) => t === 0)).toHaveLength(size)
    expect(times.at(-1)).toBe(after.arrivalEndMin * 60)
    expect(after.durationMin - after.arrivalEndMin).toBe(kartikPurnimaMorning.durationMin - kartikPurnimaMorning.arrivalEndMin)
    expect(everyMin).toBeGreaterThan(0)
    // cars are not batched
    expect(arrivalTimes(after, after.cars).at(-1)).toBeLessThan(after.arrivalEndMin * 60)
  })

  it('holding-area on the Pushkar demo cuts time at crush risk by at least 10% in the full run', { timeout: 300_000 }, () => {
    const fixes = findBestFixes(pushkarTemple, kartikPurnimaMorning, 6)
    const held = fixes.find((f) => f.fix.kind === 'holding-area')
    expect(held?.scenario?.releaseBatch).toBeDefined()
    const full = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 600 }
    const before = runSimulation(pushkarTemple, kartikPurnimaMorning, full).metrics
    const after = runSimulation(pushkarTemple, held!.scenario!, full).metrics
    expect(after.minutesAboveDanger).toBeLessThanOrEqual(before.minutesAboveDanger * 0.9)
  })

  it('close-road-shuttle is no longer offered, but applyFix still understands it (old rows)', () => {
    expect(candidateFixes(pushkarTemple).some((f) => f.kind === 'close-road-shuttle')).toBe(false)
    const fixes = shuttleFixes(pushkarTemple)
    const fix = fixes[0]!
    expect(fix).toBeDefined()
    expect(fixes.length).toBeLessThanOrEqual(3)
    const before = structuredClone(pushkarTemple)
    const after = applyFix(pushkarTemple, fix)
    expect(pushkarTemple).toEqual(before)
    expect(after.roads.segments.some((s) => s.id === fix.targetId)).toBe(false)
    const stop = after.elements.find((e) => e.id === `shuttle-${fix.targetId}`)!
    expect(stop.kind).toBe('dropoff')
    expect(after.roads.segments.some((s) => s.id === stop.roadId)).toBe(true)
    expect(after.elements.some((e) => e.kind === 'dropoff' && e.roadId === fix.targetId)).toBe(false)
    const run = runSimulation(after, { ...kartikPurnimaMorning, walkers: 100, cars: 30, twoWheelers: 10, arrivalEndMin: 20, durationMin: 30 }, { ...DEFAULT_SIM_OPTIONS, fast: true })
    expect(run.metrics.peakDensity).toBeGreaterThanOrEqual(0)
  })
})
