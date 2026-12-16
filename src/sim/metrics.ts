import { DENSITY_DANGER, type Metrics, type Vec2 } from '../shared/types'
import { around, type Crowd } from './crowd'
import type { Grid } from './grid'

// How dangerous a run was.

/** What the traffic simulation reports at each observation. */
export interface CarsState {
  /** Longest queue of stopped cars right now, metres. */
  jamLengthM: number
  /** Average delay per car so far, minutes. */
  avgDelayMin: number
  /** Average delay per through car so far, minutes; absent with no through traffic. */
  throughDelayMin?: number
}

/** People per m² of walkable ground in the 3 x 3 cells around each person. */
export function densityPerPerson(crowd: Crowd, grid: Grid): Float32Array {
  const density = new Float32Array(crowd.count)
  for (let i = 0; i < crowd.count; i++) {
    const c = crowd.cell[i]
    const col = c % grid.w
    density[i] = around(crowd.inCell, grid.w, grid.h, col, (c - col) / grid.w) / crowd.openArea[c]
  }
  return density
}

export class MetricsTracker {
  private peak = 0
  private peakAt: Vec2 = { x: 0, y: 0 }
  private peakAtSec = 0
  private dangerSec = 0
  private jamM = 0
  private delayMin = 0
  private throughMin: number | undefined
  private clearSec = 0
  private lastSec = 0
  /** When and where someone was first at crush-risk density (A29). Not part of `result()`. */
  firstDanger: { tSec: number; at: Vec2 } | undefined

  /** Has anyone spent time at crush-risk density yet? A crowd packed only as the run starts has spent none. */
  get hadDanger(): boolean {
    return this.dangerSec > 0
  }

  /** Call at regular times through the run, in order. Pass `density` if it is already worked out. */
  observe(tSec: number, crowd: Crowd, grid: Grid, cars?: CarsState, density = densityPerPerson(crowd, grid)): void {
    let worst = -1
    for (let i = 0; i < density.length; i++) if (worst < 0 || density[i] > density[worst]) worst = i
    if (worst >= 0) {
      if (density[worst] > this.peak) {
        this.peak = density[worst]
        this.peakAt = { x: crowd.x[worst], y: crowd.y[worst] }
        this.peakAtSec = tSec
      }
      if (density[worst] >= DENSITY_DANGER) {
        this.dangerSec += tSec - this.lastSec
        this.firstDanger ??= { tSec, at: { x: crowd.x[worst], y: crowd.y[worst] } }
      }
    }
    if (cars) {
      this.jamM = Math.max(this.jamM, cars.jamLengthM)
      this.delayMin = cars.avgDelayMin
      if (cars.throughDelayMin !== undefined) this.throughMin = cars.throughDelayMin
    }
    // Still clearing while anyone has not arrived yet.
    this.clearSec = crowd.waiting > 0 ? tSec : crowd.lastReachedSec
    this.lastSec = tSec
  }

  result(): Metrics {
    return {
      peakDensity: this.peak,
      peakDensityAt: { ...this.peakAt },
      peakDensityAtSec: this.peakAtSec,
      minutesAboveDanger: this.dangerSec / 60,
      maxJamLengthM: this.jamM,
      avgCarDelayMin: this.delayMin,
      timeToClearMin: this.clearSec / 60,
      ...(this.throughMin !== undefined && { throughDelayMin: this.throughMin }),
    }
  }
}
