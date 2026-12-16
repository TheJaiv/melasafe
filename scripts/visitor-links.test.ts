import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { crushWindow, timeRange } from '../src/app/eventPlanView.ts'
import { qrPath } from '../src/app/planQr.ts'
import { QR_MAX_CHARS } from '../src/app/planLink.ts'
import { clockAt } from '../src/app/scenario.ts'
import { decodeVisitor, visitorCode, visitorLink } from '../src/app/visitorLink.ts'
import { visitorPayload } from '../src/app/visitorPayload.ts'
import { SHOWN_DEMOS } from '../src/demos/demos.ts'
import { parseSaved } from '../src/demos/savedResult.ts'
import type { SimResult } from '../src/shared/types.ts'
import { runLayoutOf } from './demo-pictures.ts'
import { baseOf, RESULTS_DIR } from './demo-results.ts'

// A43, on the demos. They need public/ and their full runs, so they are here and not in src/.
const LIVE = 'https://melasafe-woad.vercel.app'
const EXTRAS = { date: '2026-12-20', helpline: '+91 98000 00000', wear: 'Orange caps and a yellow jacket' }
const saved = (id: string) => parseSaved(JSON.parse(readFileSync(new URL(`${id}.json`, RESULTS_DIR), 'utf8')))!

/** Chinnaswamy's run takes about a minute: its saved result, with frames that put people at every gate and every 10 minutes at
 * another level, which compresses worse than the real ones. */
const TOO_SLOW = 'backtest-chinnaswamy'
const madeUpFrames = (gates: { x: number; y: number }[], minutes: number): SimResult['frames'] =>
  Array.from({ length: minutes * 6 + 1 }, (_, k) => ({
    tSec: k * 10,
    people: Float32Array.from(gates.flatMap((g, i) => (Math.floor(k / 60) % gates.length === i ? [g.x, g.y, g.x, g.y] : [g.x, g.y]))),
    cars: new Float32Array(),
    peopleDensity: Float32Array.from(gates.flatMap((_g, i) => (Math.floor(k / 60) % gates.length === i ? [1, [1, 4, 6, 6, 1][Math.floor(k / 60) % 5]] : [1]))),
    roadLoad: {},
  }))

describe('visitor links of the demos (A43)', () => {
  it('fit a QR code and come back whole; the demos where everyone leaves have none', async () => {
    const none: string[] = []
    for (const d of SHOWN_DEMOS) {
      const layout = await runLayoutOf(d)
      const { plan, result } = saved(d.id)
      const gates = layout.elements.filter((e) => e.kind === 'gate').map((e) => e.points[0])
      const run = d.id === TOO_SLOW ? { ...result, frames: madeUpFrames(gates, d.scenario.durationMin) } : baseOf(d, layout).full
      const payload = await visitorPayload(layout, d.scenario, run, plan, EXTRAS)
      if (!payload) {
        none.push(d.id)
        continue
      }
      const link = await visitorLink(LIVE, payload)
      expect(link.length, d.id).toBeLessThan(QR_MAX_CHARS)
      expect(qrPath(link), d.id).not.toBeNull()
      expect(await decodeVisitor(visitorCode(new URL(link).hash)!), d.id).toEqual(payload)
      if (d.id !== 'pushkar') continue

      // The busy window is the one on the result page.
      const window = crushWindow(plan.timeline)!
      expect(timeRange(d.scenario, payload.busy!.fromMin, payload.busy!.toMin)).toBe('5:51 to 7:30 AM')
      expect(timeRange(d.scenario, window.atMin, window.untilMin)).toBe('5:51 to 7:30 AM')
      expect(payload.levels).toEqual([0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2])
      expect(payload.quiet.map((q) => `${clockAt(payload.start, q.fromMin)} to ${clockAt(payload.start, q.toMin)}`)).toEqual(['5:00 AM to 5:30 AM'])
      // Not the post at the steps, where the crush is.
      expect(payload.posts.find((v) => v.id === payload.meetAt)?.name).toBe('Parking ground')
    }
    expect(none).toEqual(SHOWN_DEMOS.filter((d) => d.scenario.mode === 'exit-all').map((d) => d.id))
  }, 240_000)
})
