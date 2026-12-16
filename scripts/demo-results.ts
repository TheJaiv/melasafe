// What each demo on /demos shows, worked out once and saved (B46), so a demo opens with its verdict, safe number, "If more come" and
// fixes on screen. Every number comes the way the page gets it: the same run, the same follow-up checks, the same plan.
// Run after changing a demo or the simulator (a few minutes): npx tsx --tsconfig tsconfig.app.json scripts/demo-results.ts [id ...]
// (scripts/demo-results.test.ts fails when a saved result no longer matches.)

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { quietNote } from '../src/app/barricadeCheck.ts'
import { planFrom } from '../src/app/planFrom.ts'
import { cardLine } from '../src/demos/cardLine.ts'
import { SHOWN_DEMOS, type Demo } from '../src/demos/demos.ts'
import { type SavedResult, savedFixes } from '../src/demos/savedResult.ts'
import { pickKey } from '../src/demos/trainedPicks.ts'
import type { Layout, LadderStep, SimResult } from '../src/shared/types.ts'
import { verifyBarricades } from '../src/sim/barricades.ts'
import { runSimulation } from '../src/sim/engine.ts'
import { findBestFixes } from '../src/sim/fixit.ts'
import { crowdLadder } from '../src/sim/ladder.ts'
import { expectedPeople, safeLimit, type SafeLimit } from '../src/sim/safeLimit.ts'
import { score } from '../src/sim/score.ts'
import { PICTURE_SIM_OPTIONS, runLayoutOf } from './demo-pictures.ts'

/** BROWSER_CHECKS_MAX_PEOPLE in src/app/useEventPlan.ts, which plain node cannot import; the test holds the two equal. */
export const MAX_PEOPLE = 20_000
export const RESULTS_DIR = new URL('../public/demo-results/', import.meta.url)
export const CARDS_FILE = new URL('../src/demos/cardLines.json', import.meta.url)

/** The run the page does first, with its frames and as it is saved. */
export function baseOf(demo: Demo, layout: Layout): { full: SimResult; saved: SimResult } {
  const full = runSimulation(layout, demo.scenario, PICTURE_SIM_OPTIONS)
  return { full, saved: { ...full, frames: [] } }
}

/** The slow follow-up checks: the safe limit, "If more come" and the fixes. The page skips them for a very big crowd. */
export function checksOf(demo: Demo, layout: Layout): { limit: SafeLimit | null; ladder: LadderStep[]; fixes?: SavedResult['fixes'] } {
  if (expectedPeople(demo.scenario) > MAX_PEOPLE) return { limit: null, ladder: [] }
  const before = runSimulation(layout, demo.scenario, { ...PICTURE_SIM_OPTIONS, frameEverySec: 2, fast: true })
  const limit = safeLimit(layout, demo.scenario)
  return {
    limit,
    ladder: crowdLadder(layout, demo.scenario),
    fixes: { baseScore: score(before.metrics), found: findBestFixes(layout, demo.scenario, 3, undefined, before, limit.people).map(({ layout: _made, ...f }) => f) },
  }
}

export async function demoResult(demo: Demo): Promise<SavedResult> {
  const layout = await runLayoutOf(demo)
  const { full, saved } = baseOf(demo, layout)
  const { limit, ladder, fixes } = checksOf(demo, layout)
  const planned = planFrom(layout, demo.scenario, full, { safeLimit: null }).barricades
  const check = limit !== null && planned.some((b) => b.kind !== 'block')
  const plan = planFrom(layout, demo.scenario, full, {
    safeLimit: limit?.people ?? null,
    safeLimitRange: limit?.range,
    ladder,
    ...(check && { barricades: verifyBarricades(layout, demo.scenario, planned).map(quietNote) }),
  })
  return { key: pickKey(layout, demo.scenario), result: saved, plan, ...(fixes && { fixes }) }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  mkdirSync(RESULTS_DIR, { recursive: true })
  const only = process.argv.slice(2)
  for (const demo of SHOWN_DEMOS.filter((d) => only.length === 0 || only.includes(d.id))) {
    const started = Date.now()
    const made = await demoResult(demo)
    // JSON writes a number it cannot hold as null, so refuse it here.
    const text = `${JSON.stringify(made, (name, v: unknown) => {
      if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${demo.id}: ${name} is ${v}, which JSON cannot hold`)
      return v
    })}\n`
    const back = JSON.parse(text) as SavedResult
    // A fix is saved without its layout: it must come out as the one that was tried.
    const layout = await runLayoutOf(demo)
    for (const f of savedFixes(back, layout)) {
      const again = runSimulation(f.layout, f.scenario ?? demo.scenario, { ...PICTURE_SIM_OPTIONS, frameEverySec: 2, fast: true }).metrics
      if (score(again) !== f.score) throw new Error(`${demo.id}: "${f.fix.description}" is not the fix that was tried`)
    }
    writeFileSync(new URL(`${demo.id}.json`, RESULTS_DIR), text)
    console.log(`${demo.id}: ${cardLine(made.plan, demo.scenario)} (${(text.length / 1024).toFixed(0)} KB, ${((Date.now() - started) / 1000).toFixed(0)} s)`)
  }
  const lines = SHOWN_DEMOS.flatMap((d) => {
    const file = new URL(`${d.id}.json`, RESULTS_DIR)
    return existsSync(file) ? [[d.id, cardLine((JSON.parse(readFileSync(file, 'utf8')) as SavedResult).plan, d.scenario)]] : []
  })
  writeFileSync(CARDS_FILE, `${JSON.stringify(Object.fromEntries(lines), null, 2)}\n`)
}
