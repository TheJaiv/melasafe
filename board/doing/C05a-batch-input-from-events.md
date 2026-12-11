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

- [ ] 1,000 or more lines in batch_in.jsonl
- [ ] running it twice gives the same file

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
