import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { SHOWN_DEMOS } from '../src/demos/demos.ts'
import { parseSaved } from '../src/demos/savedResult.ts'
import { expectedPeople, isSafe, searchSafeLimit } from '../src/sim/safeLimit.ts'
import { runLayoutOf } from './demo-pictures.ts'
import { MAX_PEOPLE, RESULTS_DIR } from './demo-results.ts'

// A40: the safe number the app works out on four workers is the one saved for each demo, which `safeLimit` found one run after another.
it('the parallel safe limit is the serial one on every demo', { timeout: 300_000 }, async () => {
  for (const d of SHOWN_DEMOS.filter((d) => expectedPeople(d.scenario) <= MAX_PEOPLE)) {
    const layout = await runLayoutOf(d)
    const { plan } = parseSaved(JSON.parse(readFileSync(new URL(`${d.id}.json`, RESULTS_DIR), 'utf8')))!
    const found = await searchSafeLimit(d.scenario, 4, async (_, job) => isSafe(layout, d.scenario, job))
    expect([found.people, found.range], d.id).toEqual([plan.safeLimit, plan.safeLimitRange])
  }
})
