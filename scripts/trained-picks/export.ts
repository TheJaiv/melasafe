// Step 1 of scripts/trained-picks/run.sh (task C20): every demo on /demos as { id, key, layout, scenario, before }.
// Run: npx tsx scripts/trained-picks/export.ts <out.jsonl>
//
// `layout` is the demo's drawn layout, as the app holds it after opening the demo; `before` is the same fast run the
// training rows used (scripts/sim-batch.ts), on the layout the demo runs (with its baked buildings, B36).

import { readFileSync, writeFileSync } from 'node:fs'
import { exampleWithRoads, parseRoads } from '../../src/app/exampleVenue.ts'
import { demoLayout } from '../../src/demos/demoBuildings.ts'
import { DEMOS } from '../../src/demos/demos.ts'
import { pickKey } from '../../src/demos/trainedPicks.ts'
import { DEFAULT_SIM_OPTIONS, type Layout } from '../../src/shared/types.ts'
import { runSimulation } from '../../src/sim/engine.ts'

const out = process.argv[2]
if (!out) throw new Error('usage: npx tsx scripts/trained-picks/export.ts <out.jsonl>')

// In the browser the Pushkar demo fetches its roads; here they are read from the same file.
const pushkarRoads = parseRoads(JSON.parse(readFileSync(new URL('../../public/venues/pushkar.roads.json', import.meta.url), 'utf8')))

const lines: string[] = []
for (const demo of DEMOS) {
  const started = Date.now()
  const layout: Layout = demo.id === 'pushkar' ? exampleWithRoads(pushkarRoads) : await demo.load()
  const run = runSimulation(demoLayout(layout), demo.scenario, { ...DEFAULT_SIM_OPTIONS, fast: true })
  lines.push(JSON.stringify({ id: demo.id, key: pickKey(layout, demo.scenario), layout, scenario: demo.scenario, before: run.metrics }))
  console.error(`${demo.id}: peak ${run.metrics.peakDensity.toFixed(1)}/m², ${run.metrics.minutesAboveDanger.toFixed(1)} min at crush risk (${Math.round((Date.now() - started) / 1000)} s)`)
}
writeFileSync(out, lines.join('\n') + '\n')
console.error(`wrote ${lines.length} demos to ${out}`)
