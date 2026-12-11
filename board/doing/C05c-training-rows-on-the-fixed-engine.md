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

- [ ] 1,000+ kept rows from the fixed engine, with the event details mapped in
- [ ] the kind mix is in DECISIONS.md, and no single kind is over 40% (if one is, say why)
- [ ] `rows.jsonl` and `heldout.jsonl` committed

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
