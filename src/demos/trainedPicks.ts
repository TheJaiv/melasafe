// Our trained model's pick for each demo (task C20). The model (Qwen3.5-4B with the LoRA adapter Adaption's
// AutoScientist trained, run 588c2dca) runs on a laptop, not in the browser or on Vercel, so its answers are
// made ahead of time by scripts/trained-picks/run.sh and shipped in trainedPicks.json. The app checks each
// pick live with the simulator (B43). Never edit the JSON by hand: rerun the script.
import type { Fix, Layout, Scenario } from '../shared/types'
import data from './trainedPicks.json'

export interface TrainedPick {
  /** pickKey(layout, scenario) of the demo as the script ran it; show the pick only while the demo still matches. */
  key: string
  /** The simulator's own candidate that the model's answer matched (matchCandidate in ai/eval_fixes.ts); null if none. */
  fix: Fix | null
  /** What the model answered, before matching. */
  proposed: unknown
  /** False when the answer matches no change the simulator can make on this layout. */
  valid: boolean
  /** The model's own words, cut to 200 characters. Any number in it is the model's guess, not a simulator result. */
  why: string
  model: string
  madeOn: string
}

export interface TrainedPicks {
  model: string
  madeOn: string
  adapterSha256: string
  baseModel: string
  decoding: Record<string, unknown>
  note: string
  picks: Record<string, TrainedPick>
}

export const trainedPicks = data as unknown as TrainedPicks

/** The pick for a demo id, or null when the script made none. */
export function trainedPick(demoId: string): TrainedPick | null {
  return trainedPicks.picks[demoId] ?? null
}

/** JSON with object keys sorted, so the same layout and scenario give the same text in any order. */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(v) ?? 'null'
}

/** A short hash of a demo's drawn layout and scenario (cyrb53 over canonical JSON), as 14 hex digits. */
export function pickKey(layout: Layout, scenario: Scenario): string {
  const text = canonical({ layout, scenario })
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0')
}
