import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { planFrom } from '../src/app/planFrom.ts'
import { BROWSER_CHECKS_MAX_PEOPLE } from '../src/app/useEventPlan.ts'
import { cardLine } from '../src/demos/cardLine.ts'
import { SHOWN_DEMOS } from '../src/demos/demos.ts'
import { parseSaved } from '../src/demos/savedResult.ts'
import { pickKey } from '../src/demos/trainedPicks.ts'
import { runLayoutOf } from './demo-pictures.ts'
import { baseOf, CARDS_FILE, checksOf, MAX_PEOPLE, RESULTS_DIR } from './demo-results.ts'

// A demo's saved result (B46) must be what the page works out live. After changing a demo or the simulator:
// npx tsx --tsconfig tsconfig.app.json scripts/demo-results.ts
const saved = (id: string) => parseSaved(JSON.parse(readFileSync(new URL(`${id}.json`, RESULTS_DIR), 'utf8')))!
const stale = (id: string) => `${id}: saved result is stale, run npx tsx --tsconfig tsconfig.app.json scripts/demo-results.ts`
const asSaved = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown

/** Takes about a minute to run, so only its inputs are checked: a change to the simulator alone shows in the others. */
const TOO_SLOW = 'backtest-chinnaswamy'

describe('saved demo results', () => {
  it('skip the follow-up checks where the page does', () => {
    expect(MAX_PEOPLE).toBe(BROWSER_CHECKS_MAX_PEOPLE)
  })

  it('were made from each demo as it is now, and the cards say the same', async () => {
    const cards = JSON.parse(readFileSync(CARDS_FILE, 'utf8')) as Record<string, string>
    expect(Object.keys(cards)).toHaveLength(SHOWN_DEMOS.length)
    for (const d of SHOWN_DEMOS) {
      expect(saved(d.id).key, stale(d.id)).toBe(pickKey(await runLayoutOf(d), d.scenario))
      expect(cards[d.id], stale(d.id)).toBe(cardLine(saved(d.id).plan, d.scenario))
    }
  })

  it('match the run and the plan the simulator gives today', async () => {
    for (const d of SHOWN_DEMOS.filter((d) => d.id !== TOO_SLOW)) {
      const layout = await runLayoutOf(d)
      const was = saved(d.id)
      const now = baseOf(d, layout)
      expect(asSaved(now.saved), stale(d.id)).toEqual(was.result)
      const { safeLimit, safeLimitRange, ladder, barricades } = was.plan
      expect(asSaved(planFrom(layout, d.scenario, now.full, { safeLimit, safeLimitRange, ladder, barricades })), stale(d.id)).toEqual(was.plan)
    }
  }, 180_000)

  // The safe limit, "If more come" and the fixes take minutes on the others, so one small demo stands for them.
  it('match the follow-up checks of today', async () => {
    const d = SHOWN_DEMOS.find((d) => d.id === 'society')!
    const { limit, ladder, fixes } = checksOf(d, await runLayoutOf(d))
    const { plan, fixes: was } = saved(d.id)
    expect([limit?.people, limit?.range], stale(d.id)).toEqual([plan.safeLimit, plan.safeLimitRange])
    expect(asSaved(ladder), stale(d.id)).toEqual(plan.ladder)
    expect(asSaved(fixes), stale(d.id)).toEqual(was)
  }, 120_000)
})
