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

- [x] Pushkar and Kashi Vishwanath gate cards print stop-entry numbers
- [x] tests; `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

Done at Sat 12:48. Nothing left.

## Result

Gate cards print the rule and one line per check time with room to write the count (English or Hindi), counted from the low end of the safe range. Checked in a local production build: Pushkar's steps gate reads 200 / 800 / 1,400 / 1,600 from 5:30 to 7:00 AM, each Kashi gate 350 / 850 / 1,200 from 6:03 to 6:10 PM, no console errors. A gate counts only the people whose route walks through it: Shanti Vihar's side gate reads 300, its guests on foot, because residents and drivers are already inside. No numbers when everyone is leaving (all three back-tests are that kind). Not tried on a real printer.

