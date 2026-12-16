// Fix evaluator for the proof number (task C08a). Run: npx tsx ai/eval_fixes.ts in.jsonl out.jsonl [workers]
//
// Each input line: { id, layout, scenario, proposals: [{ source, fix }] }, where `fix` is what an advisor
// (a model, a rule, or the full search) proposed, or null if it gave no usable answer.
// Each output line: { id, beforeScore, results: [{ source, valid, fix, score, improvement }] }.
//
// A proposed fix is matched to the simulator's own candidate of the same kind and target, with the closest
// parameters (candidateFixes in src/sim/fixit.ts), so an advisor is judged on which change it chose, not on
// whether it guessed a coordinate to the metre. No candidate of that kind and target: valid = false.
// Scores use the same fast run as Fix it; lower is safer; improvement = 1 - score / beforeScore.

import { createReadStream, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { pathToFileURL } from 'node:url'
import { createInterface } from 'node:readline'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { applyFix, candidateFixes } from '../src/sim/fixit.ts'
import { runSimulation } from '../src/sim/engine.ts'
import { score } from '../src/sim/score.ts'
import { DEFAULT_SIM_OPTIONS, type Fix, type Layout, type Scenario } from '../src/shared/types.ts'

const FAST = { ...DEFAULT_SIM_OPTIONS, fast: true }

interface Input {
  id: string
  layout: Layout
  scenario: Scenario
  proposals: { source: string; fix: Fix | null }[]
}

/** The simulator's candidate closest to the proposal: same kind and target, then nearest numeric parameters. */
export function matchCandidate(layout: Layout, proposed: Fix | null): Fix | null {
  if (!proposed || typeof proposed !== 'object' || !proposed.kind || !proposed.targetId) return null
  const same = candidateFixes(layout).filter((c) => c.kind === proposed.kind && c.targetId === proposed.targetId)
  if (same.length === 0) return null
  const distance = (c: Fix) =>
    Object.entries(c.params).reduce((sum, [k, v]) => {
      const p = Number((proposed.params ?? {})[k])
      return typeof v === 'number' && Number.isFinite(p) ? sum + Math.abs(v - p) : sum + (typeof v === 'number' ? 1000 : 0)
    }, 0)
  return same.reduce((best, c) => (distance(c) < distance(best) ? c : best))
}

function runLine(line: string): string {
  let id: unknown
  try {
    const input = JSON.parse(line) as Input
    id = input.id
    const before = runSimulation(input.layout, input.scenario, FAST)
    const beforeScore = score(before.metrics)
    const problems = before.warnings?.length ?? 0
    const cache = new Map<string, number>()
    const results = input.proposals.map(({ source, fix }) => {
      const matched = matchCandidate(input.layout, fix)
      if (!matched) return { source, valid: false, fix: null, score: beforeScore, improvement: 0 }
      const key = JSON.stringify(matched)
      if (!cache.has(key)) {
        const run = runSimulation(applyFix(input.layout, matched), input.scenario, FAST)
        // A change that breaks the layout (people with no way through) counts as no better.
        cache.set(key, (run.warnings?.length ?? 0) > problems ? beforeScore : score(run.metrics))
      }
      const s = cache.get(key)!
      return { source, valid: true, fix: matched, score: s, improvement: beforeScore > 0 ? 1 - s / beforeScore : 0 }
    })
    return JSON.stringify({ id, beforeScore, results })
  } catch (error) {
    return JSON.stringify({ id: typeof id === 'string' ? id : null, error: error instanceof Error ? error.message : String(error) })
  }
}

if (!isMainThread) {
  parentPort!.on('message', (job: { index: number; line: string }) => parentPort!.postMessage({ index: job.index, output: runLine(job.line) }))
} else if (process.argv[2] && import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // Only when run as a script: importing matchCandidate (scripts/trained-picks/finish.ts) must not start a run.
  const [inFile, outFile, workerCount] = process.argv.slice(2)
  const lines: string[] = []
  for await (const line of createInterface({ input: createReadStream(inFile) })) if (line.trim()) lines.push(line)
  const results: string[] = new Array(lines.length)
  const started = Date.now()
  let next = 0
  let done = 0
  await new Promise<void>((finish, fail) => {
    if (lines.length === 0) return finish()
    const workers = Array.from({ length: Math.min(Number(workerCount) || availableParallelism(), lines.length) }, () => new Worker(new URL(import.meta.url)))
    const send = (w: Worker) => (next < lines.length ? w.postMessage({ index: next, line: lines[next++] }) : void w.terminate())
    for (const w of workers) {
      w.on('message', ({ index, output }: { index: number; output: string }) => {
        results[index] = output
        done++
        if (done % 10 === 0 || done === lines.length) console.error(`${done} of ${lines.length} done, ${Math.round((Date.now() - started) / 1000)} s`)
        if (done === lines.length) finish()
        send(w)
      })
      w.on('error', fail)
      send(w)
    }
  })
  writeFileSync(outFile, results.map((r) => `${r}\n`).join(''))
  console.error(`Wrote ${lines.length} lines to ${outFile} in ${Math.round((Date.now() - started) / 1000)} s`)
}
