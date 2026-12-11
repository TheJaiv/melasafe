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

- Fri 20:33: `ai/invent_events.py` written. Subdomains: religion.hinduism, culture.traditions_customs, entertainment.events_live, news.public_safety, transportation.urban_mobility. The prompt asks for an organiser's WhatsApp-style brief; the completion is JSON with `venue` (= A11 `VenueParams`) and `scenario` (= `Scenario` minus name and seed) plus festival, place, citySize, timeOfDay and localHabits.
- Estimate (estimate=True): **50 credits for 500 rows**; 1,250 credits available. Jaiv approved.
- Fri 20:38: launched. Dataset id `11cd0dd3-1b8c-44d3-9f4f-35dca8d6610c` (also in `ai/data/invent_job.json`). If this session stops, run `--download` to pick it up.
- Next step: `ai/.venv/bin/python ai/invent_events.py --launch` (saves the dataset id in `ai/data/invent_job.json`, idempotency key makes a retry safe), then `--download` (waits, writes `ai/data/events_raw.jsonl` and the checked `ai/data/events.jsonl`).

## Result
