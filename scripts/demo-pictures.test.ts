import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APP_SIM_OPTIONS } from '../src/app/useSimulation.ts'
import { SHOWN_DEMOS } from '../src/demos/demos.ts'
import { demoPicture, inputsOf, PICTURE_SIM_OPTIONS, PICTURES_DIR } from './demo-pictures.ts'

// The saved pictures on /demos must show what a run of that demo gives (B32). After changing a demo or the simulator:
// npx tsx --tsconfig tsconfig.app.json scripts/demo-pictures.ts
const saved = (id: string) => readFileSync(new URL(`${id}.svg`, PICTURES_DIR), 'utf8').replaceAll('\r\n', '\n')

/** Takes about a minute to run, so only its inputs are checked: a change to the simulator alone shows in the others. */
const TOO_SLOW = 'backtest-chinnaswamy'
const stale = (id: string) => `${id}: saved picture is stale, run npx tsx --tsconfig tsconfig.app.json scripts/demo-pictures.ts`

describe('demo pictures', () => {
  it('are drawn from the same run the app does', () => {
    expect(PICTURE_SIM_OPTIONS).toEqual(APP_SIM_OPTIONS)
  })

  it('were drawn from each demo as it is now', async () => {
    for (const d of SHOWN_DEMOS) expect(saved(d.id).split('\n')[0], stale(d.id)).toBe(`<!-- inputs ${await inputsOf(d)} -->`)
  })

  it('match what the simulator gives today', async () => {
    for (const d of SHOWN_DEMOS.filter((d) => d.id !== TOO_SLOW)) expect(await demoPicture(d) === saved(d.id), stale(d.id)).toBe(true)
  }, 180_000)
})
