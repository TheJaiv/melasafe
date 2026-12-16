import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import pushkarSaved from '../../public/demo-results/pushkar.json'
import { useEventPlan } from '../app/useEventPlan'
import { pushkarTemple } from '../shared/examples'
import type { Metrics, SimResult } from '../shared/types'
import { CARD_DEMOS, pushkarDemoScenario, SHOWN_DEMOS } from './demos'
import { agrees, compareWithSaved, parseSaved, recheckText } from './savedResult'

const saved = parseSaved(pushkarSaved)!

/** What the page has before any follow-up check is done: no effect runs here. */
function planWith(live: SimResult | null, withSaved = true) {
  let out: ReturnType<typeof useEventPlan> | undefined
  function Page() {
    out = useEventPlan(pushkarTemple, pushkarDemoScenario, live, undefined, withSaved ? saved : null)
    return null
  }
  renderToStaticMarkup(createElement(Page))
  return out!
}
const liveWith = (m: Partial<Metrics>): SimResult => ({ ...saved.result, metrics: { ...saved.result.metrics, ...m } })

describe("a demo's saved result (B46)", () => {
  it('is the whole plan before anything has run', () => {
    const now = planWith(null)
    expect(now.plan).toEqual(saved.plan)
    expect(now.plan!.safeLimitRange).toBeDefined()
    expect(now.plan!.ladder).toHaveLength(4)
    expect([now.checking, now.recheck]).toEqual([false, 'running'])
  })

  it('keeps its safe number and "If more come" while the live checks are still running', () => {
    const now = planWith(liveWith({}))
    expect(now.plan!.safeLimitRange).toEqual(saved.plan.safeLimitRange)
    expect(now.plan!.ladder).toEqual(saved.plan.ladder)
    expect(now.recheck).toBe('running')
  })

  it('goes at once when the live run says otherwise', () => {
    const now = planWith(liveWith({ minutesAboveDanger: 3 }))
    expect([now.plan!.safeLimit, now.plan!.ladder, now.checking, now.recheck]).toEqual([null, undefined, true, 'changed'])
  })

  it('changes nothing for a plan that is not a demo', () => {
    expect(planWith(null, false)).toMatchObject({ plan: null, recheck: null })
    expect(planWith(liveWith({}), false)).toMatchObject({ checking: true, recheck: null })
  })

  it('counts another browser\'s small differences as the same, and says so when a number on screen changed', () => {
    expect(agrees(liveWith({ minutesAboveDanger: saved.result.metrics.minutesAboveDanger + 0.2 }).metrics, saved.result.metrics)).toBe(true)
    expect(agrees(liveWith({ peakDensityAt: { x: 90, y: 90 } }).metrics, saved.result.metrics)).toBe(false)
    expect(compareWithSaved(saved.plan, { ...saved.plan })).toBe('same')
    const other = { ...saved.plan, safeLimitRange: { low: 100, high: 200 } }
    expect(compareWithSaved(saved.plan, other)).toBe('changed')
    expect(recheckText('changed', other, null)).toContain('The saved result said Not safe, holds about 100 to 200.')
    expect(recheckText('running', saved.plan, 0.341)).toBe('Saved result, being re-checked on your device: 34% of the crowd walked.')
  })

  it('refuses a file that is not a saved result', () => {
    for (const bad of [null, '<!doctype html>', {}, { key: 'x', plan: {}, result: {} }]) expect(parseSaved(bad)).toBeNull()
  })
})

describe('the cards on /demos (B46)', () => {
  it('start with Pushkar, Elphinstone and Kashi, end with Chinnaswamy, and leave none out', () => {
    const ids = CARD_DEMOS.map((d) => d.id)
    expect(ids.slice(0, 3)).toEqual(['pushkar', 'backtest-elphinstone', 'kashi-vishwanath'])
    expect(ids.at(-1)).toBe('backtest-chinnaswamy')
    expect([...ids].sort()).toEqual(SHOWN_DEMOS.map((d) => d.id).sort())
  })
})
