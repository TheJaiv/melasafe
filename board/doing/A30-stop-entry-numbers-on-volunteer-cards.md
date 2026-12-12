# A30 Stop-entry numbers on the gate volunteers' cards (F5)

- Lane: A (simulation); one small edit in a lane B file
- Depends on: A14, A17, A28
- Files: src/sim/barricades.ts (planPosts), src/sim/eventPlan.ts, tests, src/app/printText.ts (print the line on the card). `PlanPost.stopEntry` is already in src/shared/types.ts.
- Owner: Aditya (lane A, MacBook, main tree)
- Started: Sat 12:39 IST

## Goal

Give each gate volunteer a printed rule they can follow on the day without a control room: "If more than 1,200 people have gone in through this gate by 6:00 PM, close it for 5 minutes and send word to the main post."

## Interfaces

- For each gate post, from the arrival curve at the safe limit (A14, A28): 3 to 5 check times across the arrival window, with the count by then through that gate. Round the counts (nearest 50, or 10 for small events).
- Not for everyone-leaves runs or back-tests.
- The volunteer card prints the rule and a tally line to fill in by hand.

## Done when

- [ ] Pushkar and Kashi Vishwanath gate cards print stop-entry numbers
- [ ] tests; `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

Sat 12:50: `src/sim/stopEntry.ts`, `planPosts` and the card wording are in and tested. Next: no numbers for back-tests (only `exit-all` is skipped now), and fix the per-gate share: walkers whose route crosses no entry gate (Shanti Vihar's towers and parking) are still counted at the side gate.

## Result
