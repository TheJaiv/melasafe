// Prints the headline numbers of every demo on the current engine, so the README, the deck, the video
// and the demo cards can be checked against it after the engine changes.
// Run: npx tsx scripts/demo-numbers.ts [--quick] [--fixes] [--ladder]
//
//   (default)  one full-size fast run per demo, then the safe limit (a few runs more; Pushkar takes about a minute)
//   --quick    skip the safe limit
//   --fixes    also list what Fix it finds for each demo that is not safe (Pushkar takes a minute or two)
//   --ladder   also print "If more come" (A29): each demo at 1, 1.5, 2 and 3 times its crowd
//
// These are Node numbers from the fast engine. The app runs the same engine in a worker with a few more
// seeds for the safe limit, so its range can differ slightly (for example 1,600 to 1,700 against 1,700 to
// 1,700 on Pushkar, DECISIONS 10:10). The numbers should agree to about that much; if one is far off, the
// text that quotes it is out of date. Same inputs and seed always give the same output.

import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { exampleWithRoads, parseRoads } from '../src/app/exampleVenue.ts'
import { kashiOrdinaryDay, kashiVishwanathDham } from '../src/demos/kashiVishwanath.ts'
import { demoLayout } from '../src/demos/demoBuildings.ts'
import { kashiDemoScenario, pushkarDemoScenario } from '../src/demos/demos.ts'
import { elphinstoneBridge, elphinstoneHeldWider, elphinstoneMorning, elphinstoneWiderStairs } from '../src/shared/backtest.ts'
import { exampleEveningRush, exampleTemple } from '../src/shared/examples.ts'
import { newYearEvening, shantiVihar } from '../src/shared/society.ts'
import type { Layout, Scenario } from '../src/shared/types.ts'
import { runSimulation } from '../src/sim/engine.ts'
import { findBestFixes } from '../src/sim/fixit.ts'
import { ladderSummary } from '../src/app/ladderText.ts'
import { crowdLadder } from '../src/sim/ladder.ts'
import { expectedPeople, safeLimit } from '../src/sim/safeLimit.ts'
import { score } from '../src/sim/score.ts'

const { values: flags } = parseArgs({ options: { quick: { type: 'boolean' }, fixes: { type: 'boolean' }, ladder: { type: 'boolean' } } })

const roads = parseRoads(JSON.parse(readFileSync(new URL('../public/venues/pushkar.roads.json', import.meta.url), 'utf8')))
const FAST = { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: true }

// The same venues as /demos (src/demos/demos.ts), without the generated ones.
const demos: { id: string; layout: Layout; scenario: Scenario }[] = [
  { id: 'backtest-elphinstone', layout: elphinstoneBridge, scenario: elphinstoneMorning },
  { id: 'backtest-elphinstone-wider', layout: elphinstoneWiderStairs, scenario: elphinstoneMorning },
  { id: 'backtest-elphinstone-held', layout: elphinstoneWiderStairs, scenario: elphinstoneHeldWider },
  { id: 'society', layout: shantiVihar, scenario: newYearEvening },
  // B36: with the map's buildings and gate spreading, as the demo cards run them.
  { id: 'pushkar', layout: demoLayout(exampleWithRoads(roads)), scenario: pushkarDemoScenario },
  { id: 'kashi-vishwanath', layout: demoLayout(kashiVishwanathDham), scenario: kashiDemoScenario },
  // Not a card on /demos (A34): the source of the ordinary-day numbers in DECISIONS.
  { id: 'kashi-ordinary-day', layout: demoLayout(kashiVishwanathDham), scenario: { ...kashiOrdinaryDay, spreadToFreeGates: true } },
  { id: 'example-temple', layout: exampleTemple, scenario: exampleEveningRush },
]

const n = (x: number) => Math.round(x).toLocaleString('en-IN')
const rows: string[][] = [['demo', 'people', 'peak /m²', 'min at crush risk', 'clear (min)', 'safe limit', 'run (s)']]
for (const d of demos) {
  const t0 = Date.now()
  const { metrics: m } = runSimulation(d.layout, d.scenario, FAST)
  let limit = '-'
  if (!flags.quick) {
    const s = safeLimit(d.layout, d.scenario)
    limit = s.range ? (s.range.low === s.range.high ? n(s.range.low) : `${n(s.range.low)} to ${n(s.range.high)}`) : n(s.people)
  }
  rows.push([d.id, n(expectedPeople(d.scenario)), m.peakDensity.toFixed(1), m.minutesAboveDanger.toFixed(1), m.timeToClearMin.toFixed(0), limit, ((Date.now() - t0) / 1000).toFixed(0)])
  if (flags.fixes && m.minutesAboveDanger > 0 && !d.id.startsWith('backtest')) {
    const before = score(m)
    for (const f of findBestFixes(d.layout, d.scenario)) {
      const after = runSimulation(d.layout, f.scenario ?? d.scenario, { ...FAST, fast: true }).metrics
      rows.push([`  fix: ${f.fix.kind}`, '', after.peakDensity.toFixed(1), after.minutesAboveDanger.toFixed(1), after.timeToClearMin.toFixed(0), `score ${n(before)} to ${n(f.score)}`, ''])
    }
  }
}

const widths = rows[0].map((_, c) => Math.max(...rows.map((r) => r[c].length)))
for (const r of rows) console.log(r.map((cell, c) => cell.padEnd(widths[c])).join('  ').trimEnd())

if (flags.ladder) {
  for (const d of demos) {
    const t0 = Date.now()
    const steps = crowdLadder(d.layout, d.scenario)
    console.log(`\n${d.id}: ${ladderSummary(steps, d.scenario.startClock)} (${((Date.now() - t0) / 1000).toFixed(0)} s one run after another)`)
    for (const s of steps) {
      console.log(`  ${s.factor}x  ${n(s.people)} people: ${s.crushRuns}/${s.runs} crush runs, ${s.minutesAboveDanger.min.toFixed(1)} to ${s.minutesAboveDanger.max.toFixed(1)} min${s.where ? `, from minute ${s.firstCrushAtMin} at ${s.where}` : ''}`)
    }
  }
}
