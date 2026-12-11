# C05 Training rows from the simulator

- Lane: C (AI, Adaption, status)
- Depends on: C04, A10, A11
- Files: ai/build_rows.py, ai/data/batch_in.jsonl, ai/data/rows.jsonl, ai/data/heldout.jsonl
- Owner:
- Started:

## Goal

Turn events into proven training examples: for each event, a generated venue, its risk numbers and the best fix.

## Interfaces

- Produces: Map each event to `VenueParams` and a `Scenario`, generate 2 or 3 venues each (A11), run `scripts/sim-batch.ts` (A10), and build rows: prompt = compact text of the layout summary, scenario and before-metrics; completion = JSON `{ fix: Fix, why: string, volunteer_spots: [...], announcements: [...] }` using the simulator's best fix. Keep 10% aside in `heldout.jsonl`.

## Done when

- [ ] 1,000 or more rows in rows.jsonl
- [ ] every row's fix is one the simulator confirmed lowers the score

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
