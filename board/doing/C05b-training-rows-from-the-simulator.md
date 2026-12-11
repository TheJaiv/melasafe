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

- Fri 22:21: smoke test on 10 venues with the invented crowds as they were: 75 s CPU per venue (2.6 h for all), and most venues sat at the 8/m² ceiling for 95 to 195 min, where the best fix moved the score by 0 to 0.2 %. So `ai/make_batch_in.ts` now caps each scenario per venue type (walkers: lane pandal 2,500, temple 5,000, ghat 6,000, mela 8,000; cars 800; two-wheelers 2,000; arrivals within 90 min; runs at most 120 min). 20 random venues then took 61 s; half were calm (no fix matters) and half got fixes that cut the score 7 to 96 %.
- Running now (Jaiv's MacBook, background, about 40 min): `npx tsx scripts/sim-batch.ts ai/data/batch_in.jsonl ai/data/batch_out.jsonl`. If it stops, rerun the same command; it redoes all lines.
- Next: `ai/build_rows.py` keeps venues whose best fix cuts the score by 5 % or more. Expect about 600 rows from 1,247 venues, so the Invent v2 events (or more venues per event) are needed to reach 1,000.

## Result
