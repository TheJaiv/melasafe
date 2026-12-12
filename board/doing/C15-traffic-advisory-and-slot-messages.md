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

- [ ] tests with fixtures: both fields in en and hi; every road name and number appears in the input
- [ ] live `/api/advise` returns them
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
