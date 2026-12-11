# C04 Invent the event descriptions

- Lane: C (AI, Adaption, status)
- Depends on: C02
- Files: ai/invent_events.py, ai/data/events.jsonl
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 20:58 IST

## Goal

Use Adaption Invent to create about 500 realistic Indian mass-gathering events.

## Interfaces

- Produces: `datasets.invent` with a `dataset_prompt` asking for varied events (festival, venue type: temple compound, mela ground, lane pandal, ghat; crowd size; arrival pattern; cars and two-wheelers; local habits such as VIP queues and prasad counters; city size; time of day) and JSON completions with fields mapping to `VenueParams` and `Scenario`. Run with `estimate=True` first and write the estimate in Handoff. Download to `ai/data/events.jsonl`.

## Done when

- [ ] 500 or more rows in `ai/data/events.jsonl`
- [ ] credits used written in DECISIONS.md

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
