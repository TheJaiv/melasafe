// Draws the two crowd pictures on the front page (B23a), and the README animation, from the simulator: the Pushkar demo with the
// claimed crowd, and the same layout and morning with a crowd inside its safe limit, at the same clock time.
// Run: npx tsx scripts/home-figure.ts   (writes public/home/*.svg and docs/pushkar-crowds.gif, and prints the numbers the page quotes)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { densityBand } from '../src/app/scenario.ts'
import { exampleWithRoads, parseRoads } from '../src/app/exampleVenue.ts'
import { demoLayout } from '../src/demos/demoBuildings.ts'
import { pushkarDemoScenario as kartikPurnimaMorning } from '../src/demos/demos.ts'
import type { Frame, Scenario, Vec2 } from '../src/shared/types.ts'
import { runSimulation } from '../src/sim/engine.ts'
import { expectedPeople, scaleScenario } from '../src/sim/safeLimit.ts'

const SAFE_PEOPLE = 1600 // the low end of the Pushkar demo's safe range (scripts/demo-numbers.ts)

const roads = parseRoads(JSON.parse(readFileSync(new URL('../public/venues/pushkar.roads.json', import.meta.url), 'utf8')))
// B36: as the demo runs it, with the map's buildings and gate spreading.
const layout = demoLayout(exampleWithRoads(roads))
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

// ---- The README animation: the same two runs side by side, from the start to the end of the morning.
// Drawn into a small palette and written as a GIF here, so no image library is needed.

const PANEL_W = 400
const PANEL_H = Math.round((PANEL_W * HEIGHT_M) / WIDTH_M)
const GAP = 8
const GIF_W = PANEL_W * 2 + GAP
const PX = PANEL_W / WIDTH_M
const PALETTE = ['#ffffff', '#e4e4dc', '#c9c9c2', '#55554f', ...[0, 3, 5, 7].map((d) => densityBand(d).color)]

/** 3 x 5 dot digits, one row per number (bits 4, 2, 1). */
const GLYPHS: Record<string, number[]> = {
  '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [7, 1, 7, 4, 7], '3': [7, 1, 7, 1, 7], '4': [5, 5, 7, 1, 1],
  '5': [7, 4, 7, 1, 7], '6': [7, 4, 7, 5, 7], '7': [7, 1, 1, 1, 1], '8': [7, 5, 7, 5, 7], '9': [7, 5, 7, 1, 7],
  ':': [0, 2, 0, 2, 0], ',': [0, 0, 0, 2, 4],
}

function picture(panels: { frame: Frame; label: string }[], clock: string): Uint8Array {
  const img = new Uint8Array(GIF_W * PANEL_H)
  panels.forEach(({ frame, label }, side) => {
    const left = side * (PANEL_W + GAP)
    const px = (x: number) => (x - box.x0) * PX
    const py = (y: number) => (box.y1 - y) * PX
    const set = (x: number, y: number, c: number) => {
      if (x >= 0 && y >= 0 && x < PANEL_W && y < PANEL_H) img[y * GIF_W + left + x] = c
    }
    const disk = (cx: number, cy: number, r: number, c: number) => {
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) set(x, y, c)
    }
    const stroke = (points: Vec2[], c: number, width: number) => {
      for (let i = 0; i + 1 < points.length; i++) {
        const [a, b] = [points[i], points[i + 1]]
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * PX))
        for (let s = 0; s <= steps; s++) disk(px(a.x + ((b.x - a.x) * s) / steps), py(a.y + ((b.y - a.y) * s) / steps), width / 2, c)
      }
    }
    const fill = (points: Vec2[], c: number) => {
      for (let y = 0; y < PANEL_H; y++) {
        for (let x = 0; x < PANEL_W; x++) {
          const m = { x: box.x0 + x / PX, y: box.y1 - y / PX }
          let inside = false
          for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
            const [a, b] = [points[i], points[j]]
            if (a.y > m.y !== b.y > m.y && m.x < ((b.x - a.x) * (m.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
          }
          if (inside) set(x, y, c)
        }
      }
    }
    for (const e of layout.elements) {
      if (e.kind === 'target') {
        fill(e.points, 1)
        stroke([...e.points, e.points[0]], 3, 2)
      }
      if (e.kind === 'stall') fill(e.points, 2)
      if (e.kind === 'wall' || e.kind === 'barrier') stroke(e.points, 3, 4)
    }
    const dots: [number, number, number][] = []
    for (let i = 0, k = 0; i + 1 < frame.people.length; i += 2, k++) {
      const color = 4 + ['green', 'amber', 'red', 'darkred'].indexOf(densityBand(frame.peopleDensity[k] ?? 0).key)
      dots.push([px(frame.people[i]), py(frame.people[i + 1]), color])
    }
    for (const [x, y, c] of dots.sort((a, b) => a[2] - b[2])) disk(x, y, 3, c)
    const write = (text: string, x: number, y: number, size: number) => {
      for (const ch of text) {
        GLYPHS[ch]?.forEach((bits, row) => {
          for (let col = 0; col < 3; col++)
            if (bits & (4 >> col)) for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) set(x + col * size + dx, y + row * size + dy, 3)
        })
        x += 4 * size
      }
    }
    write(label, 12, 12, 6) // the crowd
    write(clock, PANEL_W - 12 - 5 * 4 * 3, 12, 3)
  })
  for (let y = 0; y < PANEL_H; y++) img.fill(2, y * GIF_W + PANEL_W, y * GIF_W + PANEL_W + GAP)
  return img
}

function lzw(pixels: Uint8Array, minCode: number): number[] {
  const clear = 1 << minCode
  const end = clear + 1
  const out: number[] = []
  let size = minCode + 1
  let next = end + 1
  let buffer = 0
  let bits = 0
  const dict = new Map<number, number>()
  const emit = (code: number) => {
    buffer |= code << bits
    bits += size
    while (bits >= 8) {
      out.push(buffer & 255)
      buffer >>= 8
      bits -= 8
    }
  }
  emit(clear)
  let prefix = pixels[0]
  for (let i = 1; i < pixels.length; i++) {
    const key = prefix * 256 + pixels[i]
    const known = dict.get(key)
    if (known !== undefined) {
      prefix = known
      continue
    }
    emit(prefix)
    if (next < 4096) {
      if (next === 1 << size) size++
      dict.set(key, next++)
    } else {
      emit(clear)
      dict.clear()
      size = minCode + 1
      next = end + 1
    }
    prefix = pixels[i]
  }
  emit(prefix)
  emit(end)
  if (bits) out.push(buffer & 255)
  return out
}

function gif(frames: { pixels: Uint8Array; centiseconds: number }[]): Buffer {
  const word = (v: number) => [v & 255, v >> 8]
  const bytes: number[] = [...Buffer.from('GIF89a'), ...word(GIF_W), ...word(PANEL_H), 0xf2, 0, 0]
  for (const hex of PALETTE) bytes.push(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16))
  bytes.push(0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0) // loop for ever
  for (const f of frames) {
    bytes.push(0x21, 0xf9, 4, 0, ...word(f.centiseconds), 0, 0)
    bytes.push(0x2c, 0, 0, 0, 0, ...word(GIF_W), ...word(PANEL_H), 0, 3)
    const data = lzw(f.pixels, 3)
    for (let i = 0; i < data.length; i += 255) {
      const block = data.slice(i, i + 255)
      bytes.push(block.length, ...block)
    }
    bytes.push(0)
  }
  bytes.push(0x3b)
  return Buffer.from(bytes)
}

const [startH, startM] = (kartikPurnimaMorning.startClock ?? '00:00').split(':').map(Number)
const clockAt = (sec: number) => {
  const min = startH * 60 + startM + Math.round(sec / 60)
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}
const STEP_SEC = 5 * 60
const lastSec = claimed.frames[claimed.frames.length - 1].tSec
const near = (frames: Frame[], sec: number) => frames.reduce((best, f) => (Math.abs(f.tSec - sec) < Math.abs(best.tSec - sec) ? f : best))
const movie = []
for (let sec = STEP_SEC; sec <= lastSec; sec += STEP_SEC) {
  movie.push({
    pixels: picture(
      [
        { frame: near(claimed.frames, sec), label: '6,700' },
        { frame: near(safe.frames, sec), label: '1,600' },
      ],
      clockAt(sec),
    ),
    centiseconds: 22,
  })
}
const animation = gif(movie)
writeFileSync(new URL('../docs/pushkar-crowds.gif', import.meta.url), animation)
console.log(`docs/pushkar-crowds.gif: ${movie.length} frames, ${GIF_W} x ${PANEL_H}, ${(animation.length / 1024).toFixed(0)} KB`)
