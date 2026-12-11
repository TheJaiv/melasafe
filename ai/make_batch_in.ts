// Turns every invented event into 2 or 3 generated venues with a scenario (task C05a).
// Run from the repo root:  npx tsx ai/make_batch_in.ts
// Reads ai/data/events.jsonl (C04), writes ai/data/batch_in.jsonl, one line per venue:
//   { "id": "evt-0001-v1", "eventId": "evt-0001", "layout": Layout, "scenario": Scenario }
// That is the batch runner's input (A10) plus eventId. Seeds come from the event id,
// so running this twice gives the same file. The file is large, so it stays out of git.

import { readFileSync, writeFileSync } from 'node:fs'
import { generateVenue, type VenueParams } from '../src/sim/generate'
import type { Scenario } from '../src/shared/types'

const IN = 'ai/data/events.jsonl'
const OUT = 'ai/data/batch_in.jsonl'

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
  .map((line) => JSON.parse(line))

const lines: string[] = []
let failed = 0
for (const row of events) {
  const base = hash(row.id)
  const venues = 2 + (base % 2) // 2 or 3 venues per event
  for (let k = 1; k <= venues; k++) {
    const seed = (base + k * 7919) % 2_000_000_000
    let layout
    try {
      layout = generateVenue(row.event.venue, seed)
    } catch {
      failed++
      continue
    }
    const scenario: Scenario = {
      ...row.event.scenario,
      name: [row.event.festival, row.event.place].filter(Boolean).join(', ') || row.id,
      seed,
    }
    lines.push(JSON.stringify({ id: `${row.id}-v${k}`, eventId: row.id, layout, scenario }))
  }
}

writeFileSync(OUT, lines.join('\n') + '\n')
console.log(`make_batch_in: ${events.length} events -> ${lines.length} venues (${failed} could not be generated) -> ${OUT}`)
