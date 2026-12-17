import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Layout, Metrics, Scenario } from '../shared/types'
import { FixPanel } from './FixPanel'
import { inputKey } from './useSimulation'

const layout = { elements: [] } as unknown as Layout
const scenario = { mode: 'arrive', walkers: 100, cars: 0, twoWheelers: 0, peoplePerCar: 0, arrivalStartMin: 0, arrivalEndMin: 60 } as unknown as Scenario
const metrics = (minutesAboveDanger: number) => ({ minutesAboveDanger, peakDensity: 1, maxJamLengthM: 0 }) as Metrics

/** The page after a search that found nothing worth listing. */
const page = (minutes: number, warnings: string[] = []) =>
  renderToStaticMarkup(
    createElement(FixPanel, {
      layout,
      scenario,
      sim: { status: 'done', inputKey: inputKey(layout, scenario), result: { metrics: metrics(minutes), warnings, overflowCars: 0 } } as never,
      fixit: { search: { status: 'done', fixes: [], baseScore: 0, key: inputKey(layout, scenario) }, check: null } as never,
      onRunBaseline: () => {},
      onUse: () => {},
    }),
  )

describe('Make it safer with nothing to list', () => {
  it('says the crowd fits when there is no crush risk, not that the changes failed', () => {
    expect(page(0)).toContain('The crowd fits, so there is no crush risk to reduce.')
    expect(page(0)).not.toContain('None of the changes')
  })

  it('still says nothing helped when crush risk stays', () => {
    expect(page(5)).toContain('None of the changes the simulator can try cuts the risk by 10% or more.')
  })

  it('does not say the crowd fits when some could not get in', () => {
    expect(page(0, ['20 people had no way through'])).not.toContain('The crowd fits')
  })
})
