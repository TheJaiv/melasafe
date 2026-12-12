# C15 Traffic advisory and arrival-slot messages

- Lane: C (AI)
- Depends on: none (test with hand-made fixtures until A26 and A19 land)
- Files: api/advise.py, ai/advisor/plan.py, ai/advisor/plan_prompt.py, ai/advisor/fallback.py, ai/advisor/contracts.py, ai/test_advise.py, src/app/plan.ts (`localPlan` only; say so in the handoff)
- Owner: Jaiv (lane C agent, MacBook)
- Started: Sat 12 Dec 09:11 IST

## Goal

Write the traffic advisory the way police publish one, and one short message per arrival slot, in Hindi or English.

## Interfaces

- `AdviseRequest.trafficPlan` gives `SafetyPlan.trafficAdvisory`, at most 900 characters:
  - the time window;
  - which roads are closed to vehicles;
  - where traffic from each direction goes instead;
  - where to park and how often the shuttle runs;
  - that the emergency route must stay clear;
  - one line for people on foot.

  Use road names from the layout. Never invent a road or a number.
- `AdviseRequest.slots` gives `SafetyPlan.slotMessages`, one per slot, at most 300 characters each: time window as clock times, gate, parking, and one line on why ("so nobody waits at the gate").
- Template fallback for both, in Python and in `localPlan`. The limits from C14 apply.

## Done when

- [x] tests with fixtures: both fields in en and hi; every road name and number appears in the input
- [x] live `/api/advise` returns them
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 09:19: done. Server: `ai/advisor/traffic_texts.py` (templates in en and hi, the prompt section, and `check_traffic_texts`: a model text is replaced by the template if it names a road not in `layout.roads` or the element labels, uses a number not in the input, is too long, is in the wrong language, leaves out the ambulance line, or a slot message lacks its own start time). Wired into `plan.py` (`check_request` drops a malformed `trafficPlan` or `slots`), `plan_prompt.py`, `fallback.py`, `contracts.py`, and `api/advise.py` (the 35 s budget when either is present). Tests: `ai/test_traffic_texts.py` (21) on the made-up fixture `ai/fixtures/advise_traffic.json`.
- App, `src/app/plan.ts` only: `localPlan` adds both fields through a new `trafficTexts()`: English reuses lane B's `trafficAdvisory()` and `slotMessage()` from `trafficText.ts`, and Hindi is new. Also `parsePlan` now keeps `trafficAdvisory` and `slotMessages` from the reply (it dropped them before, so lane B's screens would never have shown the AI text). Tests: `src/app/planTraffic.test.ts`.
- Live: the deployed `/api/advise` on the fixture in Hindi answered in 9.3 s from gemma-4-31b-it with both fields, and the model's texts passed the checks (English too, locally, 8.7 s).

## Result

Done Sat 09:19. `/api/advise` writes `trafficAdvisory` and `slotMessages` in English or Hindi, checked against the input's roads and numbers, with templates as the fallback; the app keeps them from the reply and has its own templates.
