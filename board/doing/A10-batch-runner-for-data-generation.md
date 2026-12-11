# A10 Batch runner for data generation

- Lane: A (simulation)
- Depends on: A09
- Files: scripts/sim-batch.ts
- Owner: Aditya (lane A agent, MacBook)
- Started: Fri 11 Dec 21:42 IST

## Goal

Run many simulations from the command line, for lane C's training data.

## Interfaces

- Consumes: `simulate`, `findBestFixes`
- Produces: `npx tsx scripts/sim-batch.ts in.jsonl out.jsonl` (add `tsx` as a devDependency). Each input line: `{ "id": string, "layout": Layout, "scenario": Scenario }`. Each output line: `{ "id", "before": Metrics, "fixes": FixResult[] (top 3, without frames or layouts) }`. Uses `fast: true`.

## Done when

- [ ] running it on 3 example lines writes 3 output lines
- [ ] 100 lines finish in under 5 minutes on a laptop
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Measured Fri 11 Dec 21:43 IST (lane A, after A08): one `fast: true` run takes about 0.9 s on the example and 1 to 3 s on generated venues of the sizes in `ai/data/events.jsonl`. `findBestFixes` runs one simulation per candidate (5 to 20), so one input line takes about 6 to 40 s. Serial, 100 lines would take 10 to 60 minutes, not 5. Run lines in parallel with `node:worker_threads` (one per core, 10 on lane A's Mac), and write each output line as soon as it finishes so a crash loses nothing. If it is still too slow, A12 has to make `fast` cheaper.
- tsx is already a devDependency (added by lane C).

## Result
