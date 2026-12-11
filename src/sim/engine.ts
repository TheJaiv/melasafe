import type { Frame, Layout, Scenario, SimOptions, SimResult } from '../shared/types'
import { createCrowd, crowdFields, stepCrowd, type Crowd } from './crowd'
import type { Grid } from './grid'
import { buildGrid } from './grid'
import { densityPerPerson, MetricsTracker } from './metrics'
import { mulberry32 } from './rng'

/** How often density is measured, in simulated seconds. */
const OBSERVE_SEC = 2
/** Step used by fast runs (Fix it, batch data), which also record no frames. */
const FAST_STEP_SEC = 1

/** Runs a whole event. `onProgress` gets 0 to 1. */
export function runSimulation(
  layout: Layout,
  scenario: Scenario,
  options: SimOptions,
  onProgress?: (fraction: number) => void,
): SimResult {
  const grid = buildGrid(layout, options.cellSize)
  const fields = crowdFields(grid)
  const crowd = createCrowd(grid, scenario, mulberry32(scenario.seed))
  const tracker = new MetricsTracker()
  const frames: Frame[] = []

  const dt = options.fast ? FAST_STEP_SEC : options.dtSec
  const steps = Math.ceil((scenario.durationMin * 60) / dt)
  let nextObserve = 0
  let nextFrame = 0
  for (let k = 0; k <= steps; k++) {
    const t = k * dt
    if (k > 0) stepCrowd(crowd, grid, fields, dt)

    const observing = t >= nextObserve || k === steps
    const recording = !options.fast && t >= nextFrame
    if (observing || recording) {
      const density = densityPerPerson(crowd, grid)
      if (observing) {
        tracker.observe(t, crowd, grid, undefined, density)
        nextObserve += OBSERVE_SEC
      }
      if (recording) {
        frames.push(frameOf(t, crowd, density))
        nextFrame += options.frameEverySec
      }
    }
    if (onProgress && k % Math.max(1, Math.floor(steps / 100)) === 0) onProgress(k / Math.max(1, steps))
    // Everyone has come and gone, so nothing more can happen.
    if (options.fast && crowd.count === 0 && crowd.waiting === 0) break
  }
  onProgress?.(1)

  const result: SimResult = { metrics: tracker.result(), frames }
  const warnings = warningsFor(layout, grid, crowd)
  if (warnings.length > 0) result.warnings = warnings
  return result
}

function frameOf(tSec: number, crowd: Crowd, peopleDensity: Float32Array): Frame {
  const people = new Float32Array(crowd.count * 2)
  for (let i = 0; i < crowd.count; i++) {
    people[i * 2] = crowd.x[i]
    people[i * 2 + 1] = crowd.y[i]
  }
  return { tSec, people, cars: new Float32Array(0), peopleDensity, roadLoad: {} }
}

/** Plain-English reasons the result may not mean much. */
function warningsFor(layout: Layout, grid: Grid, crowd: Crowd): string[] {
  const warnings: string[] = []
  if (grid.targetCells.length === 0) warnings.push('There is no darshan area or other target for people to reach.')
  else if (crowd.stuck > 0) {
    warnings.push(`${crowd.stuck} people had no way through. Check that walls and gates leave a path in and out.`)
  }
  if (!layout.elements.some((e) => e.kind === 'spawn')) warnings.push('There is no point where people on foot arrive.')
  return warnings
}
