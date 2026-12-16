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
- Fri 22:26: `ai/build_rows.py` written and tried on the 20-venue sample (9 kept). Prompt = the same layout, scenario and results text as /api/advise plus the list of allowed changes; completion = fix, why (only simulator numbers), volunteer spots, announcements. Held out: 10 % of events by hash of the event id.
- Main batch is slower than the sample: 70 of 1,247 after 331 s, so about 100 min (ends about 00:10).
- Fri 22:37: Invent v2 landed (500 more events), so the second batch uses those instead of extra venues of v1 events: `npx tsx ai/make_batch_in.ts --from 500 --out ai/data/batch_in_v2.jsonl` (1,250 venues), queued in Jaiv's session to start when the main batch ends: `npx tsx scripts/sim-batch.ts ai/data/batch_in_v2.jsonl ai/data/batch_out_v2.jsonl`, about 75 to 100 min.
- Then `ai/.venv/bin/python ai/build_rows.py` (reads all batch files), commit `ai/data/rows.jsonl` and `ai/data/heldout.jsonl`.

From lane A (Fri 11 Dec, 22:30), for the next run:

- **No need to restart the run in progress.** The simulator is faster now (2.5 times over 41 of the old uncapped venues, up to 4 times on the jammed ones; not measured on the capped ones) and gives exactly the same numbers, so its rows stay valid.
- Pull before any later run, such as the v2 events. `--shard 1/3`, `2/3` and `3/3` split a file over three laptops (see the top of `scripts/sim-batch.ts`), then `cat` the parts together and match lines by `id`.
- Each output line is `{ id, before, beforeScore, fixes: [{ fix, metrics, score }] }` or `{ id, error }`. Lower scores are safer; `fixes` is best first and can be `[]`.
- `batch_out.jsonl` is git-ignored, so a pull does not bring it. Aditya's Mac has no copy: its full run was held, and its `batch_in.jsonl` is the old uncapped one.
- Fri 22:47: lane C agent stopped (usage limit). Both batches keep running in the background on Jaiv's MacBook: main (`ai/data/batch_out.jsonl`, about 400 of 1,247 done, ends about 23:40), then v2 (`ai/data/batch_out_v2.jsonl`, 1,250 lines, starts by itself, ends about 01:15). These files are git-ignored, so only Jaiv's MacBook has them.
- Next step (on Jaiv's MacBook, once `wc -l ai/data/batch_out_v2.jsonl` shows 1250): `ai/.venv/bin/python ai/build_rows.py`, check rows.jsonl has 1,000 or more, commit `ai/data/rows.jsonl` and `ai/data/heldout.jsonl`, tick the boxes, move to done. Then C06 (estimate first, ask Jaiv before spending credits). C11 is next in the new priority list.
- Fri 23:32: lane C agent back. Preview on the first 1,150 venues: 682 kept (59 %), 36 with no fix, 432 with a fix under 5 %. Fix kinds: widen-gate 294, add-exit 158, one-way-road 89, split-entry-exit 60, move-dropoff 43, move-parking 34. Both batches together should give about 1,450 rows. `ai/adapt_rows.py` (C06) is written and waits for rows.jsonl.
- Sat 00:02: superseded by C05c (DECISIONS 00:10). Batch 1 (all 1,247 venues, 0 errors) ran on the engine from before the A20 stuck-at-wall fix, and the v2 batch was stopped at about 100 lines. No rows were committed; C05c rebuilds them on the fixed engine with the event details mapped in. `ai/build_rows.py` and `ai/make_batch_in.ts` carry over.

## Result

Superseded by C05c before any rows were committed (rows from batch 1 would lean on the A20 bug). The row builder and batch input script it produced are used by C05c.
