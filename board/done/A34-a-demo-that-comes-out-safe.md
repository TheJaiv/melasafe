# A34 A demo that comes out Safe, and "the safe limit is a lower bound" (Sunday)

- Lane: A (simulation), Sunday before 12:00
- Depends on: A28, A29
- Files: src/shared/examples.ts or src/demos, src/demos/demos.ts, docs/deck.md (one line), tests
- Owner: Aditya (lane A, MacBook)
- Started: Sat 21:12

## Goal

The fourth review's skeptical judge: Pushkar, Kashi and Chinnaswamy are all red, so "does this thing ever say yes?" The model over-flags at gates (they pass 26 to 46% less than lab data), so its safe limit is a lower bound.

## Interfaces

- One honest demo that is Safe at its own claimed crowd. Candidates: Pushkar or Kashi on an ordinary day with a sourced crowd, or Shanti Vihar with its real guest count. Write its source and where the number comes from.
- One line in "How we got this" and in the deck: "Our gates pass 26 to 46% fewer people than lab data, so the safe limit is a lower bound."

## Done when

- [ ] one demo card shows Safe at its claim, with a source for the crowd
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

Sat 21:15: the first box cannot be ticked honestly (DECISIONS 21:15). Done: `kashiOrdinaryDay` with a test and a row in `scripts/demo-numbers.ts`, and a limit note in "How we got this" that says "estimate", not "lower bound". Next: Aditya decides whether to add a Kashi ordinary-day card that reads Tight with no crush risk; then move this to done.

## Result

Closed Sat 21:34 on Aditya's call, with no demo card: the first box stays unticked because no candidate is honestly Safe (DECISIONS 21:15). Added `kashiOrdinaryDay` (no crush minutes, verdict Tight) with a test and a `demo-numbers.ts` row, and a limit note in "How we got this" that says "estimate", not "lower bound". The code (6c963c9) is on `live`. The ordinary-day numbers were measured before B36 adds buildings to Kashi.
