// Turns every invented event into 2 or 3 generated venues with a scenario (task C05a).
// Run from the repo root:  npx tsx ai/make_batch_in.ts
// More venues per event:   npx tsx ai/make_batch_in.ts --venues 4-6 --out ai/data/batch_in_more.jsonl
// Only events from evt-0500 on (Invent job v2):  npx tsx ai/make_batch_in.ts --from 500 --out ai/data/batch_in_v2.jsonl
// Reads ai/data/events.jsonl (C04), writes ai/data/batch_in.jsonl, one line per venue:
//   { "id": "evt-0001-v1", "eventId": "evt-0001", "layout": Layout, "scenario": Scenario }
// That is the batch runner's input (A10) plus eventId. Seeds come from the event id,
// so running this twice gives the same file. The file is large, so it stays out of git.

import { readFileSync, writeFileSync } from 'node:fs'
import { generateVenue, type VenueParams } from '../src/sim/generate'
import type { Scenario } from '../src/shared/types'

const IN = 'ai/data/events.jsonl'
const arg = (name: string) => {
  const i = process.argv.indexOf(name)
  return i > 0 ? process.argv[i + 1] : undefined
}
const OUT = arg('--out') ?? 'ai/data/batch_in.jsonl'
/** "4-6": venues v4 to v6 of every event. Default: v1 to v2 or v3, by the event id. */
const VENUES = arg('--venues')?.split('-').map(Number)
/** Skip events before this number, e.g. 500 for evt-0500 onwards. */
const FROM = Number(arg('--from') ?? 0)

// Invented crowds are for the whole event; a generated venue is one compound, lane or ghat.
// Above these numbers the darshan area simply fills up, no Fix it change can help, and the
// run is slow. So scenarios are capped per venue type (C05b, Fri 11 Dec).
const MAX_WALKERS: Record<VenueParams['template'], number> = {
  'lane-pandal': 2500,
  'temple-compound': 5000,
  ghat: 6000,
  'mela-ground': 8000,
}
const MAX_CARS = 800
const MAX_TWO_WHEELERS = 2000
const MAX_ARRIVAL_MIN = 90
const MAX_DURATION_MIN = 120

function capped(s: EventRow['event']['scenario'], template: VenueParams['template']): Omit<Scenario, 'name' | 'seed'> {
  const arrivalEndMin = Math.min(s.arrivalEndMin, MAX_ARRIVAL_MIN)
  return {
    ...s,
    walkers: Math.min(s.walkers, MAX_WALKERS[template]),
    cars: Math.min(s.cars, MAX_CARS),
    twoWheelers: Math.min(s.twoWheelers, MAX_TWO_WHEELERS),
    arrivalEndMin,
    durationMin: Math.min(Math.max(s.durationMin, arrivalEndMin + 30), MAX_DURATION_MIN),
  }
}

interface EventRow {
  id: string
  description: string
  event: {
    festival: string
    place: string
    venue: VenueParams
    scenario: Omit<Scenario, 'name' | 'seed'>
  }
}

/** FNV-1a: a stable 32-bit number from a string. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

const events: EventRow[] = readFileSync(IN, 'utf8')
  .split('\n')
  .filter((line) => line.trim())
  .map((line) => JSON.parse(line) as EventRow)
  .filter((row) => Number(row.id.replace('evt-', '')) >= FROM)

const lines: string[] = []
let failed = 0
for (const row of events) {
  const base = hash(row.id)
  const [first, last] = VENUES ?? [1, 2 + (base % 2)] // 2 or 3 venues per event by default
  for (let k = first; k <= last; k++) {
    const seed = (base + k * 7919) % 2_000_000_000
    let layout
    try {
      layout = generateVenue(row.event.venue, seed)
    } catch {
      failed++
      continue
    }
    const scenario: Scenario = {
      ...capped(row.event.scenario, row.event.venue.template),
      name: [row.event.festival, row.event.place].filter(Boolean).join(', ') || row.id,
      seed,
    }
    lines.push(JSON.stringify({ id: `${row.id}-v${k}`, eventId: row.id, layout, scenario }))
  }
}

writeFileSync(OUT, lines.join('\n') + '\n')
console.log(`make_batch_in: ${events.length} events -> ${lines.length} venues (${failed} could not be generated) -> ${OUT}`)
