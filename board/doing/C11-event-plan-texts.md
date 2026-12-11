# C11 Event plan texts in Hindi or English

- Lane: C (AI)
- Depends on: none (test with a hand-made EventPlan until A18 is done)
- Files: api/advise.py, ai/advisor/plan.py, ai/advisor/plan_prompt.py, ai/advisor/fallback.py, ai/advisor/contracts.py, ai/test_advise.py, src/app/plan.ts (lane B's file, for `localPlan` only; say so in the handoff)
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 23:11 IST

## Goal

Turn the event plan into the words people actually send and print: a WhatsApp message for guests, a notice for residents, banner texts and volunteer duty cards, in the chosen language.

## Interfaces

- `AdviseRequest.eventPlan` (optional, already in types.ts). When present, `SafetyPlan` also gets:
  - `guestMessage`, at most 700 characters: event and start time, which gate, where to park and what to do when lots are full, two-wheelers, one safety line;
  - `residentMessage`, at most 500 characters: roads to keep clear, where not to park, when internal roads get busy;
  - `signTexts`, one per `PlanSign` id, at most 4 words, for example "पार्किंग B" or "Parking B". Never draw arrows in text;
  - `postCards`, one per `PlanPost` id, at most 2 short lines: the duty and its time window as clock times from `scenario.startClock`.
- Model `gemma-4-31b-it`, as decided. When the API fails, use templates, both in Python (`fallback.py`) and in `src/app/plan.ts` `localPlan`.
- Never invent numbers: every number in the texts must come from the EventPlan or the Scenario.

## Done when

- [ ] test with a fixture EventPlan: all four fields present in `en` and `hi`, and every number in them appears in the input
- [ ] the fallback gives the same four fields offline
- [ ] live `/api/advise` returns them
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
