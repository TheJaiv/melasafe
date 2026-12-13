// Run the Chinnaswamy frontage layout through MelaSafe's engine and write what the crowd did, gate by gate and road by road.
//   python3 -I build_layout.py, then: npx tsx run.ts <setup> <people> <seed>
// writes results/<setup>-<people>-<seed>.json, and for seed 2025 results/heat-<setup>-<people>.json for draw_heat.py.
// setup: slow-checks | all-open | three-open. Add -nearest to send everyone to the nearest gate (A36 off), to see what that changes.
// Everything measured here was fixed before the first C18 run, "blocked" included.
// Add --record to keep the density on the streets twice a minute for the video (C19, make_video.py): it writes raw/, changes no
// file in results/, and stops with an error when the run's numbers are not the ones committed there.
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { runSimulation } from '../../src/sim/engine.ts'
import { buildGrid } from '../../src/sim/grid.ts'
import type { Layout, LayoutElement, Scenario } from '../../src/shared/types.ts'

const [name = 'slow-checks', peopleArg = '40000', seedArg = '2025'] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const RECORD = process.argv.includes('--record')
const setup = name.replace(/-nearest$/, '')
const people = Number(peopleArg)
const seed = Number(seedArg)
const here = (f: string) => new URL(f, import.meta.url)
const base: Layout = JSON.parse(readFileSync(here('./layout.json'), 'utf8'))
const gates = base.elements.filter((e) => e.kind === 'gate')

function layoutFor(v: string): Layout {
  let elements: LayoutElement[] = base.elements
  if (v === 'slow-checks') {
    // ASSUMED: every gate checks tickets or QR codes in one lane, about 2 s a person: 30 a minute.
    elements = elements.map((e) => (e.kind === 'gate' ? { ...e, throughputPerMin: 30 } : e))
  } else if (v === 'three-open') {
    // The brief's ASSUMED baseline: only G2, G7 and G18 open (reports say three opened; which three is not known).
    elements = elements.filter((e) => e.kind !== 'gate' || ['G2', 'G7', 'G18'].includes(e.id))
  } else if (v !== 'all-open') throw new Error(`Unknown setup ${v}`)
  return { ...base, elements }
}

const DANGER = 5
const NEAR_GATE_M = 25
/** Runs above this many people keep a frame a minute, to fit in memory. */
const BIG = 100_000
const FRAME_SEC = people > BIG ? 60 : 30
const RECORD_SEC = 30
/** "Blocked": a stretch of road this long, over its whole width, with DANGER or more people per m² on average. */
const STRETCH_M = 10

// At 40,000 the three seeds also move the crowd by 20%, as in the first run. At 2 and 3 lakh, a range in themselves, it is fixed.
const factor = people > BIG ? 1 : seed % 3 === 2026 % 3 ? 1.2 : seed % 3 === 2027 % 3 ? 0.8 : 1
const scenario: Scenario = {
  name: `Chinnaswamy ${name}`,
  mode: 'rush', // 60% arrive in the middle fifth of the window: about 15:12 to 15:48
  walkers: Math.round(people * factor),
  cars: 0,
  twoWheelers: 0,
  peoplePerCar: 1,
  arrivalStartMin: 0, // 14:00
  arrivalEndMin: 180, // 17:00
  durationMin: 210, // to 17:30
  seed,
  startClock: '14:00',
  spreadToFreeGates: !name.endsWith('-nearest'),
}
const layout = layoutFor(setup)
const t0 = Date.now()
let last = 0
const result = runSimulation(layout, scenario, { cellSize: 1, dtSec: 0.5, frameEverySec: RECORD ? RECORD_SEC : FRAME_SEC, fast: false }, (f) => {
  if (f - last < 0.1) return
  last = f
  console.error(`${name} ${people} ${seed}: ${Math.round(f * 100)}% after ${Math.round((Date.now() - t0) / 1000)} s`)
})
const secs = Math.round((Date.now() - t0) / 1000)
const round1 = (v: number) => Math.round(v * 10) / 10
const minutes = (frames: number) => round1((frames * FRAME_SEC) / 60)
const clock = (sec: number | null) => {
  if (sec === null) return null
  const m = 14 * 60 + Math.round(sec / 60)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

// ------------------------------------------------------------ the two roads, in 10 m stretches between their first and last gates
type Road = { name: string; from: number; stretchOf: Map<number, number>; area: number[] }
const grid = buildGrid(layout, 1)
const geo = JSON.parse(readFileSync(here('./chinnaswamy_sim.geojson'), 'utf8'))
const brief = JSON.parse(readFileSync(here('./scenario.json'), 'utf8'))
const { origin_lat: LAT, origin_lon: LON } = brief.coordinates
const local = ([lng, lat]: [number, number]) => ({ x: (lng - LON) * 111320 * Math.cos((LAT * Math.PI) / 180), y: (lat - LAT) * 111320 })
const segDist = (x: number, y: number, a: { x: number; y: number }, b: { x: number; y: number }) => {
  const l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
  const t = l ? Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l)) : 0
  return Math.hypot(x - a.x - t * (b.x - a.x), y - a.y - t * (b.y - a.y))
}
const mid = (g: LayoutElement) => ({ x: (g.points[0].x + g.points[1].x) / 2, y: (g.points[0].y + g.points[1].y) / 2 })
const roads: Road[] = ["Queen's Road", 'Link Road'].map((road) => {
  const along = gates.filter((g) => g.label?.includes(road)).map(mid)
  const a = along[0]
  const b = along[along.length - 1]
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length]
  const half = brief.road_width_m_ASSUMED[road] / 2
  const lines = geo.features.filter((f: any) => f.properties.name === road && f.geometry.type === 'LineString').map((f: any) => f.geometry.coordinates.map(local))
  const stretchOf = new Map<number, number>()
  const area: number[] = []
  for (let c = 0; c < grid.blocked.length; c++) {
    if (grid.blocked[c]) continue
    const x = grid.origin.x + (c % grid.w) + 0.5
    const y = grid.origin.y + Math.floor(c / grid.w) + 0.5
    const s = (x - a.x) * ux + (y - a.y) * uy
    if (s < 0 || s > length) continue
    if (!lines.some((l: any) => l.slice(1).some((q: any, i: number) => segDist(x, y, l[i], q) <= half))) continue
    const k = Math.floor(s / STRETCH_M)
    stretchOf.set(c, k)
    area[k] = (area[k] ?? 0) + 1
  }
  return { name: road, from: 0, stretchOf, area: Array.from(area, (v) => v ?? 0) }
})

// ------------------------------------------------------------ frame by frame
const perGate = new Map(gates.map((g) => [g.id, { frames: 0, first: null as number | null, most: 0, peak: 0 }]))
const centres = gates.map((g) => ({ id: g.id, ...mid(g) }))
const perRoad = roads.map(() => ({ crush: 0, blocked: 0, first: null as number | null, mostPeople: 0, mostAt: 0, densest: 0, longest: 0, atEnd: 0 }))
const { min, max } = base.walkArea
const hw = Math.ceil((max.x - min.x) / 2)
const heat = new Float32Array(hw * Math.ceil((max.y - min.y) / 2))
const lastFrame = new Int32Array(heat.length).fill(-1)
// Frames do not change the run, so every other one of a recording is what the same run without it measures.
const frames = result.frames.filter((f) => f.tSec % FRAME_SEC === 0)
frames.forEach((f, k) => {
  const hit = new Map<string, number>()
  const on = roads.map((r) => new Float64Array(r.area.length))
  const crush = roads.map(() => false)
  for (let i = 0; i < f.peopleDensity.length; i++) {
    const d = f.peopleDensity[i]
    const x = f.people[2 * i]
    const y = f.people[2 * i + 1]
    const cell = Math.floor(y - grid.origin.y) * grid.w + Math.floor(x - grid.origin.x)
    roads.forEach((r, j) => {
      const s = r.stretchOf.get(cell)
      if (s === undefined) return
      on[j][s]++
      if (d >= DANGER) crush[j] = true
    })
    // Only people outside count: a stadium with 35,000 in it is not a queue.
    if (d < DANGER || grid.places!.placeOf[cell] > 0) continue
    let best = centres[0]
    let bestD = Infinity
    for (const g of centres) {
      const away = Math.hypot(x - g.x, y - g.y)
      if (away < bestD) {
        bestD = away
        best = g
      }
    }
    if (bestD <= NEAR_GATE_M) {
      hit.set(best.id, (hit.get(best.id) ?? 0) + 1)
      perGate.get(best.id)!.peak = Math.max(perGate.get(best.id)!.peak, d)
    }
    const j = Math.floor((y - min.y) / 2) * hw + Math.floor((x - min.x) / 2)
    if (lastFrame[j] !== k) {
      lastFrame[j] = k
      heat[j] += FRAME_SEC / 60
    }
  }
  for (const [id, n] of hit) {
    const g = perGate.get(id)!
    g.frames++
    g.first ??= f.tSec
    g.most = Math.max(g.most, n)
  }
  roads.forEach((r, j) => {
    const out = perRoad[j]
    const total = on[j].reduce((a, n) => a + n, 0)
    const density = r.area.map((m2, s) => (m2 > 0 ? on[j][s] / m2 : 0))
    let run = 0
    let longest = 0
    for (const v of density) longest = Math.max(longest, (run = v >= DANGER ? run + 1 : 0))
    if (crush[j]) out.crush++
    if (longest > 0) {
      out.blocked++
      out.first ??= f.tSec
    }
    out.longest = Math.max(out.longest, longest * STRETCH_M)
    out.densest = Math.max(out.densest, ...density)
    if (total > out.mostPeople) {
      out.mostPeople = total
      out.mostAt = f.tSec
    }
    out.atEnd = total
  })
})

mkdirSync(here('./results'), { recursive: true })
const lastPeople = frames[frames.length - 1].people.length / 2
const summary = {
  setup: name,
  people: scenario.walkers,
  seed,
  engine: execSync('git rev-parse --short HEAD', { cwd: here('.') }).toString().trim(),
  runSec: secs,
  minutesAtCrushAnywhere: round1(result.metrics.minutesAboveDanger),
  full: result.full?.[0] ? { at: clock(result.full[0].atMin * 60), outside: result.full[0].outside } : null,
  // People who had not found room on the map by the end: the streets we simulate were full where they arrive.
  noRoomOnTheMap: scenario.walkers - lastPeople,
  warnings: result.warnings ?? [],
  cameInBy: result.gateEntries?.byGate ?? null,
  gates: [...perGate].map(([id, g]) => ({ id, minutesAtCrush: minutes(g.frames), from: clock(g.first), mostPeopleAtCrush: g.most, peak: round1(g.peak) })),
  roads: roads.map((r, j) => ({
    road: r.name,
    metres: r.area.length * STRETCH_M,
    areaM2: r.area.reduce((a, v) => a + v, 0),
    minutesAtCrush: minutes(perRoad[j].crush),
    minutesBlocked: minutes(perRoad[j].blocked),
    blockedFrom: clock(perRoad[j].first),
    longestBlockedM: perRoad[j].longest,
    densestStretchPerM2: round1(perRoad[j].densest),
    mostPeople: perRoad[j].mostPeople,
    mostAt: clock(perRoad[j].mostAt),
    atEnd: perRoad[j].atEnd,
  })),
}
const resultFile = here(`./results/${name}-${people}-${seed}.json`)
if (RECORD) {
  // The densest person in each 1 m square of the picture's crop (the one in draw_heat.py), people per m² times 25, streets only.
  const [X0, X1, Y0, Y1] = [-215, 215, -265, 135]
  const w = X1 - X0
  const h = Y1 - Y0
  const raw = new Uint8Array(w * h * result.frames.length)
  const rows = result.frames.map((f, k) => {
    let outside = 0
    for (let i = 0; i < f.peopleDensity.length; i++) {
      const x = f.people[2 * i]
      const y = f.people[2 * i + 1]
      if (grid.places!.placeOf[Math.floor(y - grid.origin.y) * grid.w + Math.floor(x - grid.origin.x)] > 0) continue
      outside++
      if (x < X0 || x >= X1 || y < Y0 || y >= Y1) continue
      const at = k * w * h + Math.floor(Y1 - y) * w + Math.floor(x - X0)
      raw[at] = Math.max(raw[at], Math.min(255, Math.max(1, Math.round(f.peopleDensity[i] * 25))))
    }
    return { tSec: f.tSec, outside, inside: f.peopleDensity.length - outside }
  })
  mkdirSync(here('./raw'), { recursive: true })
  writeFileSync(here(`./raw/${name}-${people}.bin`), raw)
  writeFileSync(here(`./raw/${name}-${people}.json`), JSON.stringify({ w, h, crop: [X0, X1, Y0, Y1], startClock: scenario.startClock, fullAtMin: result.full?.[0]?.atMin ?? null, capacity: result.full?.[0]?.capacity ?? null, rows }))
  const same = (v: string) => JSON.stringify({ ...JSON.parse(v), engine: '', runSec: 0 })
  if (same(readFileSync(resultFile, 'utf8')) !== same(JSON.stringify(summary))) {
    writeFileSync(here(`./raw/${name}-${people}-summary.json`), JSON.stringify(summary, null, 1) + '\n')
    console.error('The recording does not match the committed run. Do not use it: compare raw/*-summary.json with results/.')
    process.exit(1)
  }
  console.log('The recording matches the committed run.')
} else {
  writeFileSync(resultFile, JSON.stringify(summary, null, 1) + '\n')
  if (seed === 2025) {
    // Minutes at crush density per 2 m square, only the squares that had any.
    const squares = Array.from(heat, (v, i) => [i, round1(v)]).filter(([, v]) => v > 0)
    writeFileSync(here(`./results/heat-${name}-${people}.json`), JSON.stringify({ w: hw, h: heat.length / hw, cell: 2, min, squares }) + '\n')
  }
}
console.log(`${name} ${people} ${seed} done in ${secs} s: crush ${summary.minutesAtCrushAnywhere} min, full ${summary.full?.at ?? '-'}`)
