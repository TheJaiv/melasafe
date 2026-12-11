# C05b Training rows from the simulator

- Lane: C (AI, Adaption, status)
- Depends on: C05a, A10
- Files: ai/build_rows.py, ai/data/batch_out.jsonl, ai/data/rows.jsonl, ai/data/heldout.jsonl
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 22:12 IST

Split from C05 on Fri 11 Dec (Jaiv agreed). C05a makes the batch input; this half runs the simulator on it.

## Goal

Turn events into proven training examples: for each event, a generated venue, its risk numbers and the best fix.

## Interfaces

- Consumes: `ai/data/batch_in.jsonl` (C05a), `scripts/sim-batch.ts` (A10).
- Produces: run `npx tsx scripts/sim-batch.ts ai/data/batch_in.jsonl ai/data/batch_out.jsonl`, then `ai/build_rows.py` builds rows: prompt = compact text of the layout summary, scenario and before-metrics; completion = JSON `{ fix: Fix, why: string, volunteer_spots: [...], announcements: [...] }` using the simulator's best fix. Keep only fixes that lower the score. Keep 10% aside in `heldout.jsonl`, split by event (all venues of one event on the same side), so the held-out test is fair.

## Done when

- [ ] 1,000 or more rows in rows.jsonl
- [ ] every row's fix is one the simulator confirmed lowers the score

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
