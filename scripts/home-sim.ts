// Records a few minutes of the Pushkar demo, one picture a second, for the video behind the front page's headline.
// home-sim.py draws it. The demo and the simulator are used as they are.
//   npx tsx --tsconfig tsconfig.app.json scripts/home-sim.ts <folder> [from minute] [to minute]
// writes <folder>/frames.bin and <folder>/scene.json.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { exampleWithRoads, parseRoads } from '../src/app/exampleVenue.ts'
import { demoLayout } from '../src/demos/demoBuildings.ts'
import { pushkarDemoScenario } from '../src/demos/demos.ts'
import { runSimulation } from '../src/sim/engine.ts'

const [folder, fromArg = '47', toArg = '57'] = process.argv.slice(2)
if (!folder) throw new Error('Say which folder to write to.')
const from = Number(fromArg)
const to = Number(toArg)

const roads = parseRoads(JSON.parse(readFileSync(new URL('../public/venues/pushkar.roads.json', import.meta.url), 'utf8')))
const layout = demoLayout(exampleWithRoads(roads))
// Stopping early changes nothing before the stop: the arrivals follow the arrival times, not the length of the run.
const result = runSimulation(layout, { ...pushkarDemoScenario, durationMin: to }, { cellSize: 1, dtSec: 0.5, frameEverySec: 1, fast: false })
const frames = result.frames.filter((f) => f.tSec >= from * 60 && f.tSec <= to * 60)

// Each picture: the number of people and of cars, then people x y, their density, and cars x y, all as 32-bit floats.
const parts: Buffer[] = []
for (const f of frames) {
  const head = new Float32Array([f.people.length / 2, f.cars.length / 2])
  for (const a of [head, f.people, f.peopleDensity.slice(0, f.people.length / 2), f.cars]) parts.push(Buffer.from(Float32Array.from(a).buffer))
}
mkdirSync(folder, { recursive: true })
writeFileSync(`${folder}/frames.bin`, Buffer.concat(parts))
writeFileSync(
  `${folder}/scene.json`,
  JSON.stringify({ startClock: pushkarDemoScenario.startClock, tSec: frames.map((f) => f.tSec), walkArea: layout.walkArea, elements: layout.elements, roads: layout.roads }),
)
console.log(`${frames.length} pictures, ${from} to ${to} minutes, peak ${result.metrics.peakDensity.toFixed(1)}/m²`)
