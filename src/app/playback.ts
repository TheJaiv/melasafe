// Pure playback helpers (tested). Time is simulated seconds.
import type { Frame } from '../shared/types'

/** 1x plays one simulated minute per real second, so a 90-minute run takes 90 s (6 s at 16x). */
export const SIM_SEC_PER_REAL_SEC_AT_1X = 60
export const SPEEDS = [1, 4, 16] as const

/** Index of the last frame at or before t, and the fraction of the way to the next frame. */
export function frameAt(frames: Frame[], t: number): { index: number; fraction: number } {
  if (!frames.length || t <= frames[0].tSec) return { index: 0, fraction: 0 }
  let lo = 0
  let hi = frames.length - 1
  if (t >= frames[hi].tSec) return { index: hi, fraction: 0 }
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (frames[mid].tSec <= t) lo = mid
    else hi = mid
  }
  const span = frames[hi].tSec - frames[lo].tSec
  return { index: lo, fraction: span > 0 ? (t - frames[lo].tSec) / span : 0 }
}

/** People positions between two frames; snaps to `a` when people arrived or left in between. */
export function interpolatePeople(a: Frame, b: Frame | undefined, fraction: number): Float32Array {
  if (!b || fraction <= 0 || a.people.length !== b.people.length) return a.people
  const out = new Float32Array(a.people.length)
  for (let i = 0; i < out.length; i++) out[i] = a.people[i] + (b.people[i] - a.people[i]) * fraction
  return out
}

export function advanceTime(t: number, realMs: number, speed: number, endSec: number): { t: number; ended: boolean } {
  const next = t + (realMs / 1000) * SIM_SEC_PER_REAL_SEC_AT_1X * speed
  return next >= endSec ? { t: endSec, ended: true } : { t: next, ended: false }
}

/** The part of a run worth looping (B40): from 5 minutes before the worst moment to 10 after it, kept inside the run. */
export function worstWindow(worstSec: number, endSec: number): { from: number; to: number } {
  const from = Math.max(0, Math.min(worstSec, endSec) - 5 * 60)
  return { from, to: Math.min(endSec, Math.max(from + 60, worstSec + 10 * 60)) }
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** How a road is drawn under the crowd: a free one thin and pale, so the people and the jams are what stands out (B39, B40). */
export const roadLine = (load: number) => (load < 0.5 ? { width: 2, alpha: 0.3 } : { width: 5, alpha: 0.85 })

export function roadLoadColor(load: number): string {
  if (load < 0.5) return '#2e8540'
  if (load < 0.8) return '#e8a400'
  return '#d0021b'
}
