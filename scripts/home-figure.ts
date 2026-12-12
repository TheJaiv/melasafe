// Draws the two crowd pictures on the front page (B23a) from the simulator itself: the Pushkar demo with the
// claimed crowd, and the same layout and morning with a crowd inside its safe limit, at the same clock time.
// Run: npx tsx scripts/home-figure.ts   (writes public/home/*.svg and prints the numbers the page quotes)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { densityBand } from '../src/app/scenario.ts'
import { exampleWithRoads, parseRoads } from '../src/app/exampleVenue.ts'
import { kartikPurnimaMorning } from '../src/shared/examples.ts'
import type { Frame, Scenario, Vec2 } from '../src/shared/types.ts'
import { runSimulation } from '../src/sim/engine.ts'
import { expectedPeople, scaleScenario } from '../src/sim/safeLimit.ts'

const SAFE_PEOPLE = 1600 // the low end of the Pushkar demo's safe range (scripts/demo-numbers.ts)

const roads = parseRoads(JSON.parse(readFileSync(new URL('../public/venues/pushkar.roads.json', import.meta.url), 'utf8')))
const layout = exampleWithRoads(roads)
const run = (s: Scenario) => runSimulation(layout, s, { cellSize: 1, dtSec: 0.5, frameEverySec: 2, fast: false })

const claimed = run(kartikPurnimaMorning)
const safeScenario = scaleScenario(kartikPurnimaMorning, SAFE_PEOPLE / expectedPeople(kartikPurnimaMorning))
const safe = run(safeScenario)

// Both pictures show the moment the claimed crowd is at its densest.
const atSec = claimed.metrics.peakDensityAtSec
const frameAt = (frames: Frame[]) => frames.reduce((best, f) => (Math.abs(f.tSec - atSec) < Math.abs(best.tSec - atSec) ? f : best))

// One crop for both: around the spot where the claimed crowd is densest, close enough to see people.
const WIDTH_M = 56
const HEIGHT_M = 48
const at = claimed.metrics.peakDensityAt
const box = { x0: at.x - WIDTH_M / 2, x1: at.x + WIDTH_M / 2, y0: at.y - HEIGHT_M / 2, y1: at.y + HEIGHT_M / 2 }
const n = (v: number) => +v.toFixed(1)
const X = (x: number) => n(x - box.x0)
const Y = (y: number) => n(box.y1 - y) // north is up
const line = (points: Vec2[], close = false) => points.map((p, i) => `${i ? 'L' : 'M'}${X(p.x)} ${Y(p.y)}`).join('') + (close ? 'Z' : '')

function svg(frame: Frame): string {
  const out: string[] = []
  for (const e of layout.elements) {
    if (e.kind === 'target') out.push(`<path d="${line(e.points, true)}" fill="#e4e4dc" stroke="#55554f" stroke-width=".3"/>`)
    if (e.kind === 'stall') out.push(`<path d="${line(e.points, true)}" fill="#c9c9c2"/>`)
    if (e.kind === 'wall' || e.kind === 'barrier') out.push(`<path d="${line(e.points)}" fill="none" stroke="#55554f" stroke-width=".6"/>`)
  }
  // People as dots, one path per density colour, the worst drawn last so it stays visible.
  const byColor = new Map<string, { rank: number; d: string }>()
  for (let i = 0, k = 0; i + 1 < frame.people.length; i += 2, k++) {
    const density = frame.peopleDensity[k] ?? 0
    const { color } = densityBand(density)
    const group = byColor.get(color) ?? { rank: 0, d: '' }
    group.rank = Math.max(group.rank, density)
    group.d += `M${X(frame.people[i])} ${Y(frame.people[i + 1])}h0`
    byColor.set(color, group)
  }
  for (const [color, { d }] of [...byColor].sort((a, b) => a[1].rank - b[1].rank)) {
    out.push(`<path d="${d}" stroke="${color}" stroke-width=".8" stroke-linecap="round" fill="none"/>`)
  }
  // Name the box people are heading for, under it.
  for (const e of layout.elements) {
    if (e.kind !== 'target') continue
    const mid = e.points.reduce((sum, p) => sum + p.x / e.points.length, 0)
    const bottom = Math.min(...e.points.map((p) => p.y))
    out.push(`<text x="${X(mid)}" y="${n(Y(bottom) + 3.4)}" font-family="system-ui, sans-serif" font-size="2.6" text-anchor="middle" fill="#1a1a1a">Sanctum</text>`)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(box.x1 - box.x0)} ${n(box.y1 - box.y0)}"><rect width="100%" height="100%" fill="#fff"/>${out.join('')}</svg>\n`
}

const dir = new URL('../public/home/', import.meta.url)
mkdirSync(dir, { recursive: true })
for (const [name, scenario, result] of [
  ['pushkar-claimed', kartikPurnimaMorning, claimed],
  ['pushkar-safe', safeScenario, safe],
] as const) {
  const text = svg(frameAt(result.frames))
  writeFileSync(new URL(`${name}.svg`, dir), text)
  const [h, m] = (kartikPurnimaMorning.startClock ?? '00:00').split(':').map(Number)
  const min = h * 60 + m + Math.round(atSec / 60)
  console.log(
    `${name}: ${expectedPeople(scenario)} people, ${result.metrics.minutesAboveDanger.toFixed(1)} min at crush risk, ` +
      `peak ${result.metrics.peakDensity.toFixed(1)}/m², picture at ${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}, ` +
      `${(text.length / 1024).toFixed(0)} KB, box ${n(box.x1 - box.x0)} x ${n(box.y1 - box.y0)} m`,
  )
}
