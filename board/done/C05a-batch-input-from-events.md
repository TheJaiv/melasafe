# C05a Batch input from the events

- Lane: C (AI, Adaption, status)
- Depends on: C04, A11
- Files: ai/make_batch_in.ts, ai/data/batch_in.jsonl (git-ignored)
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 21:40 IST

Split from C05 on Fri 11 Dec (Jaiv agreed), so this half can run before A10 exists.

## Goal

Turn every invented event into 2 or 3 generated venues with a scenario, ready for the batch runner.

## Interfaces

- Consumes: `ai/data/events.jsonl` (C04; `event.venue` is a `VenueParams`, `event.scenario` is a `Scenario` without name and seed), `generateVenue` (A11).
- Produces: `npx tsx ai/make_batch_in.ts` writes `ai/data/batch_in.jsonl`, one line per venue: `{ "id": "evt-0001-v1", "eventId": "evt-0001", "layout": Layout, "scenario": Scenario }`. This is A10's input shape plus `eventId`. Seeds come from the event id, so running it twice gives the same file. The file is large (layouts with roads), so it stays out of git; it rebuilds in seconds. Add `tsx` as a devDependency if A10 has not yet (commit package.json and the lockfile alone).

## Done when

- [x] 1,000 or more lines in batch_in.jsonl (1,247 venues from 499 events, none failed)
- [x] running it twice gives the same file (same SHA-1)

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 21:43: done. `npx tsx ai/make_batch_in.ts` takes about 60 s (the generator checks every venue on the 1 m grid) and writes 5.7 MB, git-ignored along with `batch_out.jsonl`. Each event gets 2 or 3 venues from a hash of its id; scenario name is "festival, place".
- When Invent job v2 lands, `events.jsonl` grows to about 1,000 events. v1's ids stay the same, so rerun this script and the first 1,247 lines do not change.
- `tsx` is now a devDependency, so A10 does not need to add it.

## Result

`ai/data/batch_in.jsonl`: 1,247 generated venues with scenarios, ready for A10's batch runner (C05b).
