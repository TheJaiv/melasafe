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

- [x] 500 or more rows in `ai/data/events.jsonl`: 499 from v1 (one row had invalid JSON). v2's 500 more are added when it finishes: `--download --job v2` rebuilds the file and keeps v1's ids.
- [x] credits used written in DECISIONS.md (100: v1 50, v2 50)

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 20:33: `ai/invent_events.py` written. Subdomains: religion.hinduism, culture.traditions_customs, entertainment.events_live, news.public_safety, transportation.urban_mobility. The prompt asks for an organiser's WhatsApp-style brief; the completion is JSON with `venue` (= A11 `VenueParams`) and `scenario` (= `Scenario` minus name and seed) plus festival, place, citySize, timeOfDay and localHabits.
- Estimate (estimate=True): **50 credits for 500 rows**; 1,250 credits available. Jaiv approved.
- Fri 20:38: launched. Dataset id `11cd0dd3-1b8c-44d3-9f4f-35dca8d6610c` (now `ai/data/invent_job_v1.json`).
- Fri 21:25: v1 still `running` after 47 min with no progress shown (its record has not changed since launch). Jaiv approved a second 50-credit job as a hedge: v2, dataset `96b6ee8f-f99e-4e58-af57-b65ab5fc0a42` (`ai/data/invent_job_v2.json`). Credits: 1,250 before, 1,200 after v1, about 1,150 after v2.
- If this session stops: `ai/.venv/bin/python ai/invent_events.py --download --job v1` and the same with `--job v2`. Each writes `ai/data/events_raw_<job>.jsonl` and rebuilds `ai/data/events.jsonl` from all raw files, so whichever finishes first is enough to close C04 (500 rows).
- Next step: `ai/.venv/bin/python ai/invent_events.py --launch` (saves the dataset id in `ai/data/invent_job.json`, idempotency key makes a retry safe), then `--download` (waits, writes `ai/data/events_raw.jsonl` and the checked `ai/data/events.jsonl`).
- Fri 21:39: v1 succeeded after 60 min: 500 rows, 499 kept. Spread: 188 temple compounds, 132 lane pandals, 108 mela grounds, 71 ghats; 194 festivals; modes rush 189, exit-all 174, normal 136; walkers 300 to 15,000 (median 5,000). Small batches (s01..s10, 5 credits each) are in the script but were not run.
- v2 (`96b6ee8f-f99e-4e58-af57-b65ab5fc0a42`) still running; a background download in Jaiv's session picks it up. If that session is gone: `ai/.venv/bin/python ai/invent_events.py --download --job v2`, then commit `ai/data/`.

- Fri 22:37: v2 succeeded too (500 rows, all valid). `ai/data/events.jsonl` now has 999 events; v1's ids (evt-0001 to evt-0499) are unchanged, v2 is evt-0500 onwards. 166 of v2's festivals are not in v1.

## Result

499 invented Indian events in `ai/data/events.jsonl` (organiser's brief plus `VenueParams` and `Scenario` fields) for 50 credits; v2 adds about 500 more.
