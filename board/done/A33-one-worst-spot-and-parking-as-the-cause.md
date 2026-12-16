# A33 One worst spot everywhere, and parking as the main cause

- Lane: A (simulation), before the Sat 18:00 freeze
- Depends on: A28, A29
- Files: src/sim/eventPlan.ts, src/sim/ladder.ts, tests; one line in src/app/ladderText.ts if the wording lives there
- Owner: Jaiv (lane C agent; lane A is free since 16:30)
- Started: Sat 16:35

## Goal

The fourth review's first 60 seconds: on Elphinstone, the lead demo, the verdict says the crush is on the exit stairs, and right under it "If more come" says "crush risk near platform 2". A judge concludes the model contradicts itself. On Shanti Vihar the verdict is "Tight", then "Main cause: Nothing is short here"; the real cause, 82 cars with no space, is a small grey line below.

## Interfaces

- "If more come" names the same worst spot as the verdict (the place with the most minutes at crush density), and may add where it starts: "worst on the exit stairs; it starts at platform 2".
- When the crowd itself is fine but cars overflow, `limitBecause` is the parking: "Parking: 2 lots hold 70 cars, 152 come, 82 find no space". The crowd sentence moves to its own line. The same wording goes to print.
- Everyone-leaves runs never say "arriving" anywhere in the plan.

## Done when

- [x] Elphinstone's verdict and ladder name the same worst spot
- [x] Shanti Vihar's main cause is the parking
- [x] tests; `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- 16:50 Done in one go; checked on the dev server (Shanti Vihar card, Elphinstone verdict and ladder, no "arriving" on Elphinstone's panel). Tests: `src/sim/eventPlanCause.test.ts`, one new case in `src/app/ladderText.test.ts`.

## Result

Elphinstone's ladder names the verdict's worst spot (south exit stairs) and says the crush starts at platform 2; Shanti Vihar's main cause is "Parking: 2 lots hold 70 cars, 152 come, 82 find no space" with the crowd on its own line; everyone-leaves plans say "leaving", never "arriving". 514 tests pass.
