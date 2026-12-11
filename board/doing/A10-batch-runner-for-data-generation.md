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

- [x] running it on 3 example lines writes 3 output lines
- [ ] 100 lines finish in under 5 minutes on a laptop
- [ ] `npm run check` passes

## Handoff

Script works and is pushed; the speed box is open until A12 (speed pass) lands.

- `npx tsx scripts/sim-batch.ts in.jsonl out.jsonl [workers]`. One worker thread per core by default. Output lines come in input order, written as soon as the lines before them are done. A line that fails gives `{ id, error }`, so check for `"error"` before using a file. Output also has `beforeScore` (the score of the layout as it is).
- `fixes` are what `findBestFixes` returns (only changes that beat the original, one per kind, up to 3), so a layout that is already fine gets `fixes: []`. C05b should drop those rows or use them as "no change needed" examples.
- Speed on 10 cores, Fri 21:55: 100 mixed lines (800 to 3,200 walkers, 50 to 230 cars, 90-minute events) took 520 s. Target is under 300 s. Each line is about 17 fast runs, so a run has to get about twice as fast. That is A12.
- Seeds: `generateVenue` re-draws a bad venue with seed + 1, so neighbouring seeds can give the same venue. Space the venue seeds out (C05a), for example by 17.

- Measured Fri 11 Dec 21:43 IST (lane A, after A08): one `fast: true` run takes about 0.9 s on the example and 1 to 3 s on generated venues of the sizes in `ai/data/events.jsonl`. `findBestFixes` runs one simulation per candidate (5 to 20), so one input line takes about 6 to 40 s. Serial, 100 lines would take 10 to 60 minutes, not 5. Run lines in parallel with `node:worker_threads` (one per core, 10 on lane A's Mac), and write each output line as soon as it finishes so a crash loses nothing. If it is still too slow, A12 has to make `fast` cheaper.
- tsx is already a devDependency (added by lane C).

## Result
