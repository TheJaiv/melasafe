# C05c Training rows on the fixed engine, using the invented details

- Lane: C (AI)
- Depends on: A20 (the stuck-at-wall fix must be in the working tree before any batch starts)
- Files: ai/make_batch_in.ts, ai/build_rows.py, ai/README.md, ai/data/ (outputs stay out of git except rows and heldout)
- Owner: Jaiv (lane C agent, MacBook)
- Started: Sat 12 Dec 00:02 IST

## Goal

The first batch ran from 22:20 to 23:35 on the engine from before the stuck-at-wall fix (A20, committed 23:28), so its best fixes lean on the bug (widen-gate wins far too often). Also, the invented events' details are thrown away: `make_batch_in.ts` keeps only the template and numbers, so Invent works as a costly random-number generator. Redo both before C06 spends any credits.

## Interfaces

- Before starting, confirm with `git log` that A20's fix is in the tree, and write the commit id under Result.
- Map each invented event's details into scenario and venue parameters instead of dropping them: arrival pattern (how sharp the peak is) into the arrival window, transport mix into cars, two-wheelers and `dropoffShare`, darshan or ticket checks into the target's `throughputPerMin` (A21), stated crowd into walkers within the per-venue-type caps. Write the mapping table in `ai/README.md`.
- Re-run both batches with the shard and slowest-first options from A12, rebuild rows with `build_rows.py`, keep the 10% held-out split by event.
- Report the fix-kind mix of the kept rows and compare it with the old one in DECISIONS.md.

## Done when

- [x] 1,000+ kept rows from the fixed engine, with the event details mapped in
- [x] the kind mix is in DECISIONS.md, and no single kind is over 40% (if one is, say why)
- [x] `rows.jsonl` and `heldout.jsonl` committed

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 00:05: A20's fix (b642c9f) is in the tree. The mapping is done and committed: `ai/make_batch_in.ts` reads each event's brief and habits (table in `ai/README.md`), writes `dropoffShare` into the scenario and `throughputPerMin` onto targets, and keeps `details` on each line. 999 events -> 2,497 venues. The advise and training prompts now show both numbers.
- Blocked on A21: the engine does not read `dropoffShare` or `throughputPerMin` yet, so the batch waits. Asked the lead (Jaiv's session) whether lane A can do A21 before the A20 rebaseline.
- Next step once A21 is in: `npx tsx ai/make_batch_in.ts`, then `caffeinate -i npx tsx scripts/sim-batch.ts ai/data/batch_in.jsonl ai/data/batch_out.jsonl` (about 2.5 h on 10 cores; or split with `--shard 1/2` and `2/2` across two Macs), then `ai/.venv/bin/python ai/build_rows.py --batch-in ai/data/batch_in.jsonl --batch-out ai/data/batch_out.jsonl`. Delete the old `batch_in_v2`/`batch_out_v2` files first, since build_rows reads every batch file by default.
- Sat 00:28: A27 and A21 are done (lane C did both), and A24's bottleneck test passes at 1.0 m. Batch started on Jaiv's MacBook at 00:28 (background, caffeinate): 2,497 venues from all 999 events, on commit ed8adf3. Expect about 3 h (a 20-venue smoke test took 42 s of CPU per venue). If this session stops, rerun `caffeinate -i npx tsx scripts/sim-batch.ts ai/data/batch_in.jsonl ai/data/batch_out.jsonl` (outputs are git-ignored and only on this Mac).
- Smoke test: 13 of 20 kept, and widen-gate won 11 of them. Expect widen-gate above 40 %. Reason (A24): the model's gates pass about 1 person/s per 1 m grid cell, 26 to 46 % below lab experiments, so in the model widening a gate is unusually strong. This will be stated in DECISIONS with the final mix; the real fix is gate flow in the engine (lane A). The runner-up fixes in `batch_out.jsonl` (up to 3 kinds per venue) give C07 its rejected answers for preference pairs.

- Sat 04:40: batch finished at about 04:39 (15,050 s on 10 cores), 0 errors. `build_rows.py` kept 1,417 venues: 1,291 rows in `ai/data/rows.jsonl`, 126 in `ai/data/heldout.jsonl` (585 and 59 events, no overlap). Kind mix and the widen-gate explanation are in DECISIONS (04:40). `batch_in.jsonl` and `batch_out.jsonl` stay git-ignored on Jaiv's MacBook; `batch_out.jsonl` holds up to 3 scored fixes per venue, which C07 uses for rejected answers.

## Result

Done Sat 04:40. A20's fix is commit b642c9f; the batch ran on ed8adf3 (A20, A27 and A21 in). 1,417 rows kept (1,291 training, 126 held out); widen-gate is 65% of them because the engine's gates pass about half the lab flow (see DECISIONS 04:40).
