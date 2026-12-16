// B46: what each demo on /demos shows, saved by scripts/demo-results.ts, so it is there as soon as the demo opens. The page then
// runs the demo live and the live numbers replace these. Never edit public/demo-results/ by hand: rerun the script.
import { limitText } from '../app/eventPlanView'
import { applyFix } from '../sim/fixit'
import type { EventPlan, FixResult, Layout, Metrics, SimResult } from '../shared/types'

export interface SavedResult {
  /** pickKey(layout, scenario) of the run; shown only while the demo on screen is still that one. */
  key: string
  /** The run, without its frames: nobody moves on the map until the live run is done. */
  result: SimResult
  plan: EventPlan
  /** What Fix it finds; absent where the page does not search (a crowd too big for the browser). */
  fixes?: { baseScore: number; found: Omit<FixResult, 'layout'>[] }
}

/** The file as it came, or null. A missing file is answered with the HTML page, so the shape is checked. */
export function parseSaved(data: unknown): SavedResult | null {
  const s = data as Partial<SavedResult> | null
  return s && typeof s.key === 'string' && s.result?.metrics && Array.isArray(s.result.frames) && Array.isArray(s.plan?.timeline) ? (s as SavedResult) : null
}

/** The saved fixes with their layouts, which are not in the file: a fix that changes the event leaves the layout as it is. */
export const savedFixes = (saved: SavedResult, layout: Layout): FixResult[] =>
  (saved.fixes?.found ?? []).map((f) => ({ ...f, layout: f.scenario ? layout : applyFix(layout, f.fix) }))

/** A live run says the same as the saved one, give or take what another browser's arithmetic moves. If not, the saved one goes at once. */
export function agrees(a: Metrics, b: Metrics): boolean {
  return (
    Math.abs(a.minutesAboveDanger - b.minutesAboveDanger) <= 0.5 &&
    Math.abs(a.peakDensity - b.peakDensity) <= 0.1 &&
    Math.abs(a.timeToClearMin - b.timeToClearMin) <= 1 &&
    Math.hypot(a.peakDensityAt.x - b.peakDensityAt.x, a.peakDensityAt.y - b.peakDensityAt.y) <= 5
  )
}

export type Recheck = 'running' | 'same' | 'changed' | 'stopped'

/** How a finished live check compares with the saved plan, in what the page says about it. */
export function compareWithSaved(saved: EventPlan, live: EventPlan): 'same' | 'changed' {
  const said = (p: EventPlan) => JSON.stringify([p.verdict, limitText(p), p.ladder?.map((s) => s.crushRuns > 0)])
  return said(saved) === said(live) ? 'same' : 'changed'
}

/** The line under the verdict. `progress`: how far the live run is, 0 to 1, while it is walking the crowd. */
export function recheckText(state: Recheck, saved: EventPlan, progress: number | null): string {
  if (state === 'running') return `Saved result, being re-checked on your device${progress === null ? '' : `: ${Math.round(progress * 100)}% of the crowd walked`}.`
  if (state === 'same') return 'Re-checked on your device just now: the same result.'
  if (state === 'stopped') return 'Saved result. The re-check on your device did not finish.'
  const limit = limitText(saved)
  return `Re-checked on your device just now: these are the new numbers. The saved result said ${{ safe: 'Safe', tight: 'Tight', unsafe: 'Not safe' }[saved.verdict]}${limit ? `, holds about ${limit}` : ''}.`
}
