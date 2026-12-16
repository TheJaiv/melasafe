import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import held from '../../public/demo-results/backtest-elphinstone-held.json'
import society from '../../public/demo-results/society.json'
import { findDemo } from '../demos/demos'
import { pushkarTemple } from '../shared/examples'
import { DEFAULT_SIM_OPTIONS, type EventPlan, type Metrics } from '../shared/types'
import { runSimulation } from '../sim/engine'
import { buildEventPlan } from '../sim/eventPlan'
import { setOpenGround } from './entrances'
import { limitPace } from './eventPlanView'
import { verdict } from './fixCompare'
import { placeAt } from './newPlace'
import { MorePage } from './results/MorePage'
import { saferFinding, safeNumber } from './results/findings'
import { ownIdeas } from './simple/ideas'
import { simpleScenario, withDestination, withWayIn } from './simple/simple'
import { tightCauses, tightReason } from './tight'
import { TightLead } from './TightLead'

const fast = { ...DEFAULT_SIM_OPTIONS, fast: true }
const metricsOf = (r: { result: unknown }) => (r.result as { metrics: Metrics }).metrics
const evening = simpleScenario(5000, 2, '18:00')
const calm = { peakDensity: 2, minutesAboveDanger: 0, maxJamLengthM: 0 }

describe('why a plan is Tight (B48)', () => {
  it('has the same rule as the plan itself', () => {
    const layout = withWayIn(withDestination(placeAt(pushkarTemple, { name: 'X', lat: 19, lng: 72 }), { x: 0, y: 0 }), { x: 100, y: 0 }, false)
    const result = runSimulation(layout, simpleScenario(50, 1, '18:00'), fast)
    for (const peakDensity of [2.9, 3, 4.9])
      for (const minutesAboveDanger of [0, 0.5])
        for (const maxJamLengthM of [199, 200])
          for (const overflowCars of [0, 1]) {
            if (minutesAboveDanger > 0 && peakDensity < 5) continue // a minute at 5 per m² has a peak of 5
            const metrics = { ...result.metrics, peakDensity, minutesAboveDanger, maxJamLengthM }
            const plan = buildEventPlan(layout, evening, { ...result, metrics, overflowCars })
            expect(plan.verdict === 'safe').toBe(tightCauses(metrics, overflowCars).length === 0)
          }
  })

  it('names the parking, and says that everyone fits', () => {
    expect(tightReason(society.plan as unknown as EventPlan, metricsOf(society), findDemo('society')!.scenario)).toBe('Everyone fits, but 82 cars find no parking.')
  })

  it('never says "fits" for a crowd over the safe number', () => {
    expect(tightReason(held.plan as unknown as EventPlan, metricsOf(held), findDemo('backtest-elphinstone-held')!.scenario)).toBe(
      'This is over the safe number (about 1,300), and there is under a minute of crush risk, 10:23 to 10:33 AM.',
    )
  })

  it('names every cause, and claims nothing while the safe number is not known', () => {
    const plan = { verdict: 'tight', expectedPeople: 5000, safeLimit: null, overflowCars: 1, timeline: [] } as unknown as EventPlan
    expect(tightReason(plan, { ...calm, peakDensity: 3.4, maxJamLengthM: 244 } as Metrics, evening)).toBe('It gets crowded, 1 car finds no parking and cars queue for about 240 m.')
    expect(tightReason({ ...plan, verdict: 'safe' }, calm as Metrics, evening)).toBeNull()
  })

  it('ties the safe number to the same hours, never "at once" for people arriving (DECISIONS)', () => {
    expect(limitPace(evening)).toBe('if most arrive within the same 24 minutes') // a rush: evenly over the 2 hours, more would fit
    expect(limitPace({ ...evening, mode: 'normal' })).toBe('coming over the same 2 hours')
    expect(limitPace({ ...evening, mode: 'normal', arrivalEndMin: 45 })).toBe('coming over the same 45 minutes')
    expect(limitPace({ ...evening, mode: 'exit-all' })).toBe('leaving at once')
  })

  it('reads sensibly end to end for 5,000 people on open ground, the review\'s case', () => {
    const at = placeAt(pushkarTemple, { name: 'Siddhivinayak Temple', lat: 19.017, lng: 72.83 })
    const layout = setOpenGround(withWayIn(withWayIn(withDestination(at, { x: 0, y: 0 }), { x: 110, y: 0 }, false), { x: -110, y: 20 }, true), 'target-1', true)
    const result = runSimulation(layout, evening, { ...DEFAULT_SIM_OPTIONS, frameEverySec: 10 })
    const limit = { people: 8200, range: { low: 8200, high: 8200 } } // what safeLimit gives here, 16 Dec; 20 seconds to work out again
    const plan = buildEventPlan(layout, evening, result, { safeLimit: limit.people, safeLimitRange: limit.range })
    expect(plan.verdict).toBe('tight')
    expect(tightReason(plan, result.metrics, evening)).toMatch(/^Everyone fits, but it gets crowded, 6:\d\d to 7:\d\d PM\.$/)
    expect(saferFinding(result.metrics, null, 0)).toBe('Crowded at the peak')
    // If more come: 2× is above the safe number, whatever its own runs say.
    const ladder = [1, 2].map((factor) => ({ factor, people: 5000 * factor, runs: 4, crushRuns: 0, minutesAboveDanger: { min: 0, max: 0 } }))
    const more = renderToStaticMarkup(createElement(MorePage, { ladder, startClock: '18:00', worst: 'the event spot', tooBig: false, safe: safeNumber(plan) }))
    expect(more).toContain('2× is over the safe number')
    expect(more).toContain('No crush risk at the claimed crowd')
    expect(more).not.toContain('Fine')
    // Make it safer offers a change, and the simulator agrees that it makes the event fine.
    expect(renderToStaticMarkup(createElement(TightLead, { metrics: result.metrics, overflowCars: 0 }))).toContain('people per m²')
    const [spread] = ownIdeas(layout, evening, limit.range.low, true, result.metrics.peakDensity)
    const after = runSimulation(layout, spread.scenario!, fast)
    expect(verdict(result.metrics, after.metrics, undefined, 0, after.overflowCars).text).toMatch(/^Fine with this change/)
  }, 60_000) // a full run; slower machines need more than the default 5 s when the whole suite runs
})
