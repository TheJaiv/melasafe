// Run the Chinnaswamy frontage layout through MelaSafe's engine and report where crowd density
// reaches crush level, gate by gate. Usage:
//   python3 -I build_layout.py, then: npx tsx run.ts <variant> <people> <seeds> > out-<variant>.jsonl
//   (HEAT=1 also writes heat-<variant>-<seed>.json for draw_heat.py)
// variant: all-open | slow-checks | three-open
import { readFileSync, writeFileSync } from 'node:fs'
import { runSimulation } from '../../src/sim/engine.ts'
import type { Layout, LayoutElement, Scenario } from '../../src/shared/types.ts'

const [variant = 'all-open', peopleArg = '4000', seedsArg = '1'] = process.argv.slice(2)
const people = Number(peopleArg)
const seeds = Number(seedsArg)
const base: Layout = JSON.parse(readFileSync(new URL('./layout.json', import.meta.url), 'utf8'))
const gates = base.elements.filter((e) => e.kind === 'gate')

function layoutFor(v: string): Layout {
  let elements: LayoutElement[] = base.elements
  if (v === 'slow-checks') {
    // ASSUMED: every gate checks tickets or QR codes in one lane, about 2 s a person: 30 a minute.
    elements = elements.map((e) => (e.kind === 'gate' ? { ...e, throughputPerMin: 30 } : e))
  } else if (v === 'three-open') {
    // The brief's ASSUMED baseline: only G2, G7 and G18 open (reports say three opened; which three is not known).
    elements = elements.filter((e) => e.kind !== 'gate' || ['G2', 'G7', 'G18'].includes(e.id))
  }
  return { ...base, elements }
}

const DANGER = 5
const NEAR_GATE_M = 25
const FRAME_SEC = 30

for (let s = 0; s < seeds; s++) {
  const scenario: Scenario = {
    name: `Chinnaswamy ${variant}`,
    mode: 'rush', // 60% arrive in the middle fifth of the window: about 15:12 to 15:48
    walkers: Math.round(people * (1 + (s % 3 === 1 ? 0.2 : s % 3 === 2 ? -0.2 : 0))),
    cars: 0,
    twoWheelers: 0,
    peoplePerCar: 1,
    arrivalStartMin: 0, // 14:00
    arrivalEndMin: 180, // 17:00
    durationMin: 210, // to 17:30
    seed: 2025 + s,
    startClock: '14:00',
  }
  const t0 = Date.now()
  const result = runSimulation(layoutFor(variant), scenario, { cellSize: 1, dtSec: 0.5, frameEverySec: FRAME_SEC, fast: false })
  const secs = (Date.now() - t0) / 1000

  // Per gate: frames with any person at >= DANGER within NEAR_GATE_M (nearest gate wins), and the peak there.
  const perGate = new Map<string, { frames: number; peak: number; firstSec: number | null; maxCount: number }>()
  for (const g of gates) perGate.set(g.id, { frames: 0, peak: 0, firstSec: null, maxCount: 0 })
  const gateCentres = gates.map((g) => ({ id: g.id, x: (g.points[0].x + g.points[1].x) / 2, y: (g.points[0].y + g.points[1].y) / 2 }))
  const elsewhere = new Map<string, { frames: number; peak: number }>() // 25 m bins away from gates
  for (const f of result.frames) {
    const hit = new Map<string, number>()
    const hitElse = new Set<string>()
    for (let i = 0; i < f.peopleDensity.length; i++) {
      const d = f.peopleDensity[i]
      const x = f.people[2 * i]
      const y = f.people[2 * i + 1]
      let best = ''
      let bestD = Infinity
      for (const g of gateCentres) {
        const dist = Math.hypot(x - g.x, y - g.y)
        if (dist < bestD) {
          bestD = dist
          best = g.id
        }
      }
      if (bestD <= NEAR_GATE_M) {
        const pg = perGate.get(best)!
        if (d > pg.peak) pg.peak = d
        if (d >= DANGER) hit.set(best, (hit.get(best) ?? 0) + 1)
      } else if (d >= DANGER) {
        const key = `${Math.floor(x / 25) * 25},${Math.floor(y / 25) * 25}`
        const e = elsewhere.get(key) ?? { frames: 0, peak: 0 }
        if (d > e.peak) e.peak = d
        if (!hitElse.has(key)) {
          e.frames++
          hitElse.add(key)
        }
        elsewhere.set(key, e)
      }
    }
    for (const [id, n] of hit) {
      const pg = perGate.get(id)!
      pg.frames++
      if (pg.firstSec === null) pg.firstSec = f.tSec
      if (n > pg.maxCount) pg.maxCount = n
    }
  }
  if (process.env.HEAT) {
    // Minutes at crush density per 2 m square, for a heat map (one file per variant and seed).
    const { min, max } = base.walkArea
    const hw = Math.ceil((max.x - min.x) / 2)
    const hh = Math.ceil((max.y - min.y) / 2)
    const heat = new Float32Array(hw * hh)
    const lastFrame = new Int32Array(hw * hh).fill(-1)
    result.frames.forEach((f, k) => {
      for (let i = 0; i < f.peopleDensity.length; i++) {
        if (f.peopleDensity[i] < DANGER) continue
        const c = Math.floor((f.people[2 * i] - min.x) / 2)
        const r = Math.floor((f.people[2 * i + 1] - min.y) / 2)
        if (c < 0 || r < 0 || c >= hw || r >= hh) continue
        const j = r * hw + c
        if (lastFrame[j] === k) continue
        lastFrame[j] = k
        heat[j] += FRAME_SEC / 60 // minutes with someone at crush density in this 2 m square
      }
    })
    writeFileSync(new URL(`./heat-${variant}-${scenario.seed}.json`, import.meta.url), JSON.stringify({ w: hw, h: hh, cell: 2, min, heat: Array.from(heat, (v) => +v.toFixed(2)) }))
  }
  const clock = (sec: number | null) => {
    if (sec === null) return null
    const m = 14 * 60 + Math.round(sec / 60)
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  }
  const gatesOut = [...perGate.entries()].map(([id, v]) => ({
    id,
    minutesAtCrush: +((v.frames * FRAME_SEC) / 60).toFixed(1),
    peak: +v.peak.toFixed(1),
    from: clock(v.firstSec),
    mostPeopleAtCrush: v.maxCount,
  }))
  const elseOut = [...elsewhere.entries()]
    .map(([k, v]) => ({ bin: k, minutesAtCrush: +((v.frames * FRAME_SEC) / 60).toFixed(1), peak: +v.peak.toFixed(1) }))
    .sort((a, b) => b.minutesAtCrush - a.minutesAtCrush)
    .slice(0, 6)
  console.log(
    JSON.stringify({
      variant,
      seed: scenario.seed,
      people: scenario.walkers,
      runSec: secs,
      metrics: result.metrics,
      peakAtClock: clock(result.metrics.peakDensityAtSec),
      warnings: result.warnings,
      gates: gatesOut,
      elsewhere: elseOut,
    }),
  )
}
