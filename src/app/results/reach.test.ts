import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SIM_OPTIONS, type Layout, type Scenario, type SimResult } from '../../shared/types'
import { demoLayout } from '../../demos/demoBuildings'
import pushkar from '../../demos/pushkar.buildings.json'
import { kartikPurnimaMorning, pushkarTemple } from '../../shared/examples'
import { runSimulation } from '../../sim/engine'
import { runLayout } from '../entrances'
import { simpleScenario, withDestination, withEntrance, withWayIn } from '../simple/simple'
import { useEventPlan } from '../useEventPlan'
import { entryOnly as onlyIn, leftOutText, noVerdictText, reachOf } from './reach'
import { Results } from './Results'

const fast = { ...DEFAULT_SIM_OPTIONS, fast: true }
const scenario = simpleScenario(1000, 1, '18:00')
const noWay = (count: number): Pick<SimResult, 'warnings'> => ({ warnings: [`${count} people had no way through. Check that walls and gates leave a path in and out.`] })

/** /check as the review used it: a 20 m square on the Brahma Temple, its entrance tapped on the east edge, people from the south-east. */
const square = withDestination(
  { version: 1, name: 'Brahma Temple', origin: pushkar.origin, walkArea: { min: { x: -150, y: -150 }, max: { x: 150, y: 150 } }, elements: [], roads: { nodes: [], segments: [] } },
  { x: 0, y: 0 },
)
const temple: Layout = withWayIn(withEntrance(square, { x: 10, y: -2 }, false)!, { x: 100, y: -100 }, false)
/** The temple's own building stands round the square, so its east edge opens onto a wall. */
const shut = runLayout(temple, pushkar.buildings)
const open = runLayout(temple, null)

describe('how many people could reach the place (B45)', () => {
  it.each([
    [0, 'all'],
    [9, 'all'],
    [10, 'some'],
    [50, 'some'],
    [51, 'none'],
    [1000, 'none'],
  ])('%i of 1,000 with no way through: %s', (count, level) => {
    expect(reachOf(noWay(count), scenario).level).toBe(level)
  })

  it('says nothing for a run with no warnings, or where people waited outside a full place', () => {
    expect(reachOf({}, scenario)).toEqual({ stuck: 0, people: 1000, level: 'all' })
    expect(reachOf({ warnings: ['The hall was full (100 people) at 2:04 PM. 900 people were still outside at the end.'] }, scenario).level).toBe('all')
  })

  it('says "most" only when it is most, and tells people leaving apart from people coming', () => {
    expect(noVerdictText(reachOf(noWay(900), scenario), 'rush').head).toBe('Could not check: most people cannot reach the place')
    expect(noVerdictText(reachOf(noWay(100), scenario), 'rush').head).toBe('Could not check: too many people cannot reach the place')
    expect(noVerdictText(reachOf(noWay(900), scenario), 'exit-all').head).toBe('Could not check: most people cannot get out')
    expect(noVerdictText(reachOf(noWay(900), scenario), 'rush').todo).toMatch(/mark it as open ground/)
    expect(noVerdictText(reachOf(noWay(900), scenario), 'rush', true).todo).not.toMatch(/open ground/)
  })
})

describe('the results of a run people could not get into (B45)', () => {
  beforeAll(() => vi.stubGlobal('location', { hash: '#papers', pathname: '/check', search: '' }))
  afterAll(() => vi.unstubAllGlobals())

  /** The real page with the real plan, as both the Quick check and the Full planner show it. */
  function page(run: Layout, s: Scenario, result: SimResult): string {
    function Page() {
      const event = useEventPlan(run, s, result)
      return createElement(Results, {
        layout: temple, runLayout: run, scenario: s, result, event, head: 'THE VERDICT', tone: 'safer', cause: null, nothingToDo: '', waiting: 'WAITING', safer: 'SAFER', edit: null,
        pack: () => 'THE PAPERS', onFixWay: { label: 'Change answers', go: () => {} },
      })
    }
    return renderToStaticMarkup(createElement(Page))
  }

  it("the review's case: no verdict, no safe number and no papers, even from a link to the papers", () => {
    const crowd = simpleScenario(6700, 2, '18:00')
    const html = page(shut, crowd, runSimulation(shut, crowd, fast))
    expect(html).toContain('Could not check: most people cannot reach the place')
    expect(html).toContain('Move the entrance to an edge people can walk to, or mark it as open ground.')
    expect(html).toContain('6,700 of 6,700 people')
    expect(html).toContain('Change answers')
    expect(html.match(/Needs a way in/g)).toHaveLength(6)
    for (const gone of ['THE VERDICT', 'THE PAPERS', 'WAITING', 'Holds safely', 'Crush risk</p>', 'None found', 'Get banners']) expect(html).not.toContain(gone)
  })

  it('everyone leaves Pushkar with every gate set to Entry only: no verdict and no safe number, and the way back says which button', () => {
    const entryOnly = demoLayout({ ...pushkarTemple, elements: pushkarTemple.elements.map((e) => (e.kind === 'gate' ? { ...e, role: 'entry' as const } : e)) })
    const leaving: Scenario = { ...kartikPurnimaMorning, mode: 'exit-all' }
    const result = runSimulation(entryOnly, leaving, fast)
    expect(reachOf(result, leaving)).toEqual({ stuck: 5000, people: 5000, level: 'none' })
    const html = page(entryOnly, leaving, result)
    expect(html).toContain('Could not check: most people cannot get out')
    expect(html).toContain('a gate set to “Exit only” or “In and out”')
    for (const gone of ['THE VERDICT', 'THE PAPERS', 'Holds safely', 'None found']) expect(html).not.toContain(gone)
    // The same gates with people arriving: they get in and cannot leave, so the advice is the gate, not the entrance.
    expect([onlyIn(entryOnly), onlyIn(pushkarTemple), onlyIn({ elements: [] })]).toEqual([true, false, false])
    expect(noVerdictText(reachOf(noWay(900), scenario), 'rush', false, onlyIn(entryOnly)).head).toBe('Could not check: most people cannot get out')
    expect(reachOf(runSimulation(demoLayout(pushkarTemple), leaving, fast), leaving).level).toBe('all')
  }, 60_000) // a full run; slower machines need more than the default 5 s when the whole suite runs

  it('changes nothing under 1%, and says it under the verdict from 1% to 5%', () => {
    vi.stubGlobal('location', { hash: '', pathname: '/check', search: '' })
    const result = runSimulation(open, scenario, fast)
    expect(reachOf(result, scenario).level).toBe('all')
    const clean = page(open, scenario, result)
    expect(clean).toContain('THE VERDICT')
    expect(clean).toContain('Holds safely')
    expect(page(open, scenario, { ...result, ...noWay(9) })).toBe(clean)
    const some = page(open, scenario, { ...result, ...noWay(30) })
    const line = leftOutText(reachOf(noWay(30), scenario))
    expect(some).toContain('THE VERDICT')
    expect(some.indexOf(line)).toBeGreaterThan(some.indexOf('THE VERDICT'))
    expect(some.indexOf(line)).toBeLessThan(some.indexOf('Holds safely'))
  })
})
