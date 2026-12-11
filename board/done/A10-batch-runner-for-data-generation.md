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
- [x] 100 lines finish in under 5 minutes on a laptop
- [x] `npm run check` passes

## Handoff

Done. After the A12 speed pass, 100 mixed lines (800 to 3,200 walkers, 50 to 230 cars, 90-minute events) took 202 s on 10 cores.

- `npx tsx scripts/sim-batch.ts in.jsonl out.jsonl [workers]`. One worker thread per core by default. Output lines come in input order, written as soon as the lines before them are done. A line that fails gives `{ id, error }`, so check for `"error"` before using a file. Output also has `beforeScore` (the score of the layout as it is).
- `fixes` are what `findBestFixes` returns (only changes that beat the original, one per kind, up to 3), so a layout that is already fine gets `fixes: []`. C05b should drop those rows or use them as "no change needed" examples.
- Speed on 10 cores: about 2 s a line. 1,000 lines take about 35 minutes. On a laptop with fewer cores, pass a worker count as the third argument or expect it to be slower in proportion.
- Update, Fri 11 Dec, late: pass `--shard 1/3` (then `2/3`, `3/3`) to run a third of the lines on each of three laptops. Join the results with `cat out-1.jsonl out-2.jsonl out-3.jsonl > out.jsonl` and match lines by `id`. All three laptops need the same input file. Lines that look slowest now start first, and each output line is written as soon as it is done (in input order once the run ends).
- Update, same night: the first, uncapped `ai/data/batch_in.jsonl` (lane C has since capped it) was far heavier than the 100 above (4,500 walkers at the median), so the speeds here did not apply to it. Gridlocked venues cost 20 times a normal one. Standing people are now skipped in the crowd loop, so a baseline run of each of 41 sample lines takes 43 s in total, down from 107 s, with exactly the same metrics.
- Seeds: `generateVenue` re-draws a bad venue with seed + 1, so neighbouring seeds can give the same venue. Space the venue seeds out (C05a), for example by 17.

- Measured Fri 11 Dec 21:43 IST (lane A, after A08): one `fast: true` run takes about 0.9 s on the example and 1 to 3 s on generated venues of the sizes in `ai/data/events.jsonl`. `findBestFixes` runs one simulation per candidate (5 to 20), so one input line takes about 6 to 40 s. Serial, 100 lines would take 10 to 60 minutes, not 5. Run lines in parallel with `node:worker_threads` (one per core, 10 on lane A's Mac), and write each output line as soon as it finishes so a crash loses nothing. If it is still too slow, A12 has to make `fast` cheaper.
- tsx is already a devDependency (added by lane C).

## Result

`npx tsx scripts/sim-batch.ts in.jsonl out.jsonl` runs each line on all cores and writes the risk numbers and the best fixes; 100 lines take 202 s.
