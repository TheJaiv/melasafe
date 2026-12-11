// Runs many simulations from the command line, for the training data.
// Run: npx tsx scripts/sim-batch.ts in.jsonl out.jsonl [workers] [--shard 1/3]
//
// Each input line:  { "id": string, "layout": Layout, "scenario": Scenario }
// Each output line: { "id", "before": Metrics, "beforeScore": number,
//                     "fixes": [{ "fix": Fix, "metrics": Metrics, "score": number }] }
// `fixes` are the best changes that make the layout safer (up to 3, best first,
// at most one of each kind), without frames or layouts. A line that cannot be
// run gives { "id", "error": string } instead.
// Lines run in parallel, on one worker per core unless you say how many. The lines
// that look slowest start first, so none is left running alone at the end. Each
// output line is written as soon as it is done, so stopping early loses only the
// lines still running, and the file is put in input order at the end.
//
// To share a file between three laptops, run one of these on each:
//   npx tsx scripts/sim-batch.ts in.jsonl out-1.jsonl --shard 1/3
//   npx tsx scripts/sim-batch.ts in.jsonl out-2.jsonl --shard 2/3
//   npx tsx scripts/sim-batch.ts in.jsonl out-3.jsonl --shard 3/3
// Shard 2/3 is lines 2, 5, 8 and so on. Then, on one laptop:
//   cat out-1.jsonl out-2.jsonl out-3.jsonl > out.jsonl
// All three need the same in.jsonl. Match lines by `id`, not by their place.

import { createReadStream, createWriteStream, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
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

/** Roughly how long a line takes to run, next to the others: how many people, for how long. */
function weight(line: string): number {
  try {
    const { walkers, cars, peoplePerCar, twoWheelers, durationMin } = JSON.parse(line).scenario
    return (walkers + cars * peoplePerCar + twoWheelers * 2) * durationMin || 0
  } catch {
    return 0
  }
}

/** Runs one input line. Never throws: a bad line becomes an error line. */
function runLine(line: string): string {
  let id: unknown
  try {
    const input = JSON.parse(line)
    id = input.id
    if (typeof id !== 'string' || !input.layout || !input.scenario) throw new Error('Each line needs "id", "layout" and "scenario".')
    const run = runSimulation(input.layout, input.scenario, { ...DEFAULT_SIM_OPTIONS, fast: true })
    const fixes = findBestFixes(input.layout, input.scenario, 3, undefined, run).map(({ fix, metrics, score }) => ({ fix, metrics, score }))
    const before = run.metrics
    return JSON.stringify({ id, before, beforeScore: score(before), fixes })
  } catch (error) {
    return JSON.stringify({ id: typeof id === 'string' ? id : null, error: error instanceof Error ? error.message : String(error) })
  }
}

if (!isMainThread) {
  parentPort!.on('message', (job: Job) => parentPort!.postMessage({ index: job.index, output: runLine(job.line) } satisfies Done))
} else {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { shard: { type: 'string', default: '1/1' } } })
  const [inFile, outFile, workerCount] = positionals
  const [, shard, shards] = (/^(\d+)\/(\d+)$/.exec(values.shard) ?? []).map(Number)
  if (!inFile || !outFile || !(shard >= 1 && shard <= shards)) {
    console.error('Usage: npx tsx scripts/sim-batch.ts in.jsonl out.jsonl [workers] [--shard 1/3]')
    process.exit(1)
  }
  await main(inFile, outFile, Number(workerCount) || availableParallelism(), shard, shards)
}

async function main(inFile: string, outFile: string, workerCount: number, shard: number, shards: number): Promise<void> {
  const all: string[] = []
  for await (const line of createInterface({ input: createReadStream(inFile) })) if (line.trim()) all.push(line)
  const lines = all.filter((_, i) => i % shards === shard - 1)
  const weights = lines.map(weight)
  const order = lines.map((_, i) => i).sort((a, b) => weights[b] - weights[a])

  const out = createWriteStream(outFile)
  const results: string[] = new Array(lines.length)
  let done = 0
  let next = 0 // place in `order` of the next line to hand out
  const started = Date.now()

  await new Promise<void>((finish, fail) => {
    if (lines.length === 0) return finish()
    const workers = Array.from({ length: Math.min(workerCount, lines.length) }, () => new Worker(new URL(import.meta.url)))
    const send = (worker: Worker) => {
      const index = order[next++]
      if (index !== undefined) worker.postMessage({ index, line: lines[index] } satisfies Job)
      else void worker.terminate()
    }
    for (const worker of workers) {
      worker.on('message', ({ index, output }: Done) => {
        results[index] = output
        out.write(`${output}\n`)
        done++
        if (done % 10 === 0 || done === lines.length) {
          console.error(`${done} of ${lines.length} done, ${Math.round((Date.now() - started) / 1000)} s`)
        }
        if (done === lines.length) finish()
        send(worker)
      })
      worker.on('error', fail)
      send(worker)
    }
  })
  await new Promise((closed) => out.end(closed))
  writeFileSync(outFile, results.map((output) => `${output}\n`).join(''))
  console.error(`Wrote ${lines.length} lines to ${outFile} in ${Math.round((Date.now() - started) / 1000)} s`)
}
