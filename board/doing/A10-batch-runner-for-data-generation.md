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

## Result
