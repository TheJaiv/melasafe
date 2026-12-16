// Step 4 of scripts/trained-picks/run.sh (task C20): match each answer to the simulator's own candidate, write
// src/demos/trainedPicks.json, and print whether the fast run says each pick lowers the risk score.
// Run: npx tsx scripts/trained-picks/finish.ts <demos.jsonl> <answers.jsonl> <meta.json>
//
// The pick is never edited: a demo whose answer matches no candidate keeps `valid: false`. Whether a pick helps is
// printed for the handoff, not written for the app: the app runs that check itself (B43).

import { readFileSync, writeFileSync } from 'node:fs'
import { matchCandidate } from '../../ai/eval_fixes.ts'
import { demoLayout } from '../../src/demos/demoBuildings.ts'
import type { TrainedPick, TrainedPicks } from '../../src/demos/trainedPicks.ts'
import { DEFAULT_SIM_OPTIONS, type Fix, type Layout, type Metrics, type Scenario } from '../../src/shared/types.ts'
import { runSimulation } from '../../src/sim/engine.ts'
import { applyFix } from '../../src/sim/fixit.ts'
import { score } from '../../src/sim/score.ts'

const [demosFile, answersFile, metaFile] = process.argv.slice(2)
if (!metaFile) throw new Error('usage: npx tsx scripts/trained-picks/finish.ts <demos.jsonl> <answers.jsonl> <meta.json>')

const FAST = { ...DEFAULT_SIM_OPTIONS, fast: true }
const WHY_MAX = 200
const MODEL = 'Qwen3.5-4B, trained with Adaption AutoScientist (run 588c2dca)'

const jsonl = <T>(file: string): T[] =>
  readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as T)

/** The complete JSON object after the first `"<key>":` in a reply, even if the rest was cut off (fix_object in ai/eval_fixes.py). */
function objectAfter(text: string, key: string): unknown {
  const at = text.indexOf(`"${key}"`)
  const start = at >= 0 ? text.indexOf('{', at) : -1
  if (start < 0) return null
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < text.length; i++) {
    const ch = text[i]
    if (inString) {
      if (ch === '"' && !escaped) inString = false
      escaped = ch === '\\' && !escaped
      continue
    }
    if (ch === '"') inString = true
    else if (ch === '{') depth++
    else if (ch === '}' && --depth === 0) {
      try {
        return JSON.parse(text.slice(start, i + 1))
      } catch {
        return null
      }
    }
  }
  return null
}

/** The "why" string of a reply, or ''. */
function whyOf(text: string): string {
  const m = /"why"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(text)
  if (!m) return ''
  try {
    return JSON.parse(m[1]) as string
  } catch {
    return ''
  }
}

function cut(text: string, max: number): string {
  const t = text.trim()
  if (t.length <= max) return t
  const room = t.slice(0, max - 1)
  return `${room.slice(0, Math.max(room.lastIndexOf(' '), max / 2)).trimEnd()}…`
}

interface DemoRow {
  id: string
  key: string
  layout: Layout
  scenario: Scenario
  before: Metrics
}

const demos = jsonl<DemoRow>(demosFile)
const answers = new Map(jsonl<{ id: string; text: string }>(answersFile).map((a) => [a.id, a.text]))
const meta = JSON.parse(readFileSync(metaFile, 'utf8')) as Omit<TrainedPicks, 'picks'>

const picks: Record<string, TrainedPick> = {}
const report: string[] = ['| Demo | Model picked | Fits | Score before | Score with pick | Lowers the score |', '| --- | --- | --- | --- | --- | --- |']
for (const d of demos) {
  const text = answers.get(d.id)
  if (text === undefined) throw new Error(`no answer for ${d.id}: run step 3 again`)
  const proposed = objectAfter(text, 'fix')
  const matched = matchCandidate(d.layout, proposed as Fix | null)
  picks[d.id] = { key: d.key, fix: matched, proposed, valid: !!matched, why: cut(whyOf(text), WHY_MAX), model: MODEL, madeOn: meta.madeOn }

  const beforeRun = runSimulation(demoLayout(d.layout), d.scenario, FAST)
  const before = score(beforeRun.metrics)
  let after = '-'
  let helps = 'no change to check'
  if (matched) {
    const run = runSimulation(demoLayout(applyFix(d.layout, matched)), d.scenario, FAST)
    // As in ai/eval_fixes.ts: a change that leaves people with no way through counts as no better.
    const broke = (run.warnings?.length ?? 0) > (beforeRun.warnings?.length ?? 0)
    const s = broke ? before : score(run.metrics)
    after = `${s.toFixed(1)}${broke ? ' (breaks the layout)' : ''}`
    helps = s < before ? `yes, ${Math.round((1 - s / before) * 100)}% lower` : 'no'
  }
  const picked = matched?.description ?? (proposed ? `(no match) ${JSON.stringify(proposed).slice(0, 80)}` : '(no fix in the answer)')
  report.push(`| ${d.id} | ${picked} | ${matched ? 'yes' : 'no'} | ${before.toFixed(1)} | ${after} | ${helps} |`)
  console.error(`${d.id}: ${picked} -> ${helps}`)
}

const out: TrainedPicks = { ...meta, picks }
writeFileSync(new URL('../../src/demos/trainedPicks.json', import.meta.url), JSON.stringify(out, null, 2) + '\n')
console.log(report.join('\n'))
