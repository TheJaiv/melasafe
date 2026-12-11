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

- [x] test with a fixture EventPlan: all four fields present in `en` and `hi`, and every number in them appears in the input (`ai/test_event_texts.py`, 15 tests; fixture `ai/fixtures/advise_society.json` = Shanti Vihar run plus the app's mock event plan)
- [x] the fallback gives the same four fields offline (server `fallback.py`, and `localPlan` in `src/app/plan.ts`, tested in `src/app/planTexts.test.ts`; both read word for word the same)
- [x] live `/api/advise` returns them (en and hi, `adaption:gemma-4-31b-it`, about 10 s)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 23:18: done. Python in `ai/advisor/event_texts.py` (templates, clock times, number checks, prompt section). When the request has `eventPlan`, `/api/advise` adds the plan to the same Gemma call (35 s budget, 4,500 output tokens) and checks each of the four texts: length, at most 4 words per banner and no arrows, at most 2 lines per card, the right language, and no number that is not in the event plan, scenario or layout labels (clock times from `startClock` are allowed). A text that fails is replaced by its template, one field or one id at a time, so the plan keeps the model's good parts.
- Lane B file touched, as the task allows: `src/app/plan.ts` gets `clockAt` and `eventPlanTexts`, and `localPlan` adds the four fields when the request has an event plan. New test file `src/app/planTexts.test.ts`.
- Live check: the Vercel key is set now, so `/api/advise` answers from `adaption:gemma-4-31b-it` (this also closes C03's live check).
- Seen on the society: Hindi takes about 14 s; Gemma sometimes writes a card that breaks a check, and that card comes from the template.

## Result

/api/advise writes the guest WhatsApp message, resident notice, banner texts and volunteer cards in English or Hindi from the event plan, with every number checked against it, and templates on the server and in the app when the model fails.
