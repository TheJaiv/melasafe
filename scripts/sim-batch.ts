// Runs many simulations from the command line, for the training data.
// Run: npx tsx scripts/sim-batch.ts in.jsonl out.jsonl [workers]
//
// Each input line:  { "id": string, "layout": Layout, "scenario": Scenario }
// Each output line: { "id", "before": Metrics, "beforeScore": number,
//                     "fixes": [{ "fix": Fix, "metrics": Metrics, "score": number }] }
// `fixes` are the best changes that make the layout safer (up to 3, best first,
// at most one of each kind), without frames or layouts. A line that cannot be
// run gives { "id", "error": string } instead. Output lines come in input order.
// Lines run in parallel, on one worker per core unless you say how many.

import { createReadStream, createWriteStream } from 'node:fs'
import { availableParallelism } from 'node:os'
import { createInterface } from 'node:readline'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { findBestFixes } from '../src/sim/fixit.ts'
import { runSimulation } from '../src/sim/engine.ts'
import { score } from '../src/sim/score.ts'
import { DEFAULT_SIM_OPTIONS } from '../src/shared/types.ts'

interface Job {
  index: number
  line: string
}

interface Done {
  index: number
  output: string
}

/** Runs one input line. Never throws: a bad line becomes an error line. */
function runLine(line: string): string {
  let id: unknown
  try {
    const input = JSON.parse(line)
    id = input.id
    if (typeof id !== 'string' || !input.layout || !input.scenario) throw new Error('Each line needs "id", "layout" and "scenario".')
    const before = runSimulation(input.layout, input.scenario, { ...DEFAULT_SIM_OPTIONS, fast: true }).metrics
    const fixes = findBestFixes(input.layout, input.scenario, 3).map(({ fix, metrics, score }) => ({ fix, metrics, score }))
    return JSON.stringify({ id, before, beforeScore: score(before), fixes })
  } catch (error) {
    return JSON.stringify({ id: typeof id === 'string' ? id : null, error: error instanceof Error ? error.message : String(error) })
  }
}

if (!isMainThread) {
  parentPort!.on('message', (job: Job) => parentPort!.postMessage({ index: job.index, output: runLine(job.line) } satisfies Done))
} else {
  const [inFile, outFile, workerCount] = process.argv.slice(2)
  if (!inFile || !outFile) {
    console.error('Usage: npx tsx scripts/sim-batch.ts in.jsonl out.jsonl [workers]')
    process.exit(1)
  }
  await main(inFile, outFile, Number(workerCount) || availableParallelism())
}

async function main(inFile: string, outFile: string, workerCount: number): Promise<void> {
  const lines: string[] = []
  for await (const line of createInterface({ input: createReadStream(inFile) })) if (line.trim()) lines.push(line)

  const out = createWriteStream(outFile)
  const results: (string | undefined)[] = new Array(lines.length)
  let written = 0 // output lines already written, in order
  let next = 0 // next input line to hand out
  const started = Date.now()

  await new Promise<void>((finish, fail) => {
    if (lines.length === 0) return finish()
    const workers = Array.from({ length: Math.min(workerCount, lines.length) }, () => new Worker(new URL(import.meta.url)))
    const send = (worker: Worker) => {
      if (next < lines.length) worker.postMessage({ index: next, line: lines[next++] } satisfies Job)
      else void worker.terminate()
    }
    for (const worker of workers) {
      worker.on('message', ({ index, output }: Done) => {
        results[index] = output
        while (written < lines.length && results[written] !== undefined) out.write(`${results[written++]}\n`)
        if (written % 10 === 0 || written === lines.length) {
          console.error(`${written} of ${lines.length} done, ${Math.round((Date.now() - started) / 1000)} s`)
        }
        if (written === lines.length) finish()
        send(worker)
      })
      worker.on('error', fail)
      send(worker)
    }
  })
  await new Promise((done) => out.end(done))
  console.error(`Wrote ${lines.length} lines to ${outFile} in ${Math.round((Date.now() - started) / 1000)} s`)
}
