# A29 "If more come": the plan at 1x, 1.5x, 2x and 3x the claim (F3)

- Lane: A (simulation); small edits in lane B files are listed
- Depends on: A22 (range worker), A28
- Files: src/sim/ladder.ts (new), src/sim/ladder.test.ts (new), src/sim/index.ts, src/app/LadderPanel.tsx (new), src/app/EventPlanPanel.tsx (one line), src/app/annexureText.ts (one line). `LadderStep` and `EventPlan.ladder` are already in src/shared/types.ts.
- Owner: Aditya (lane A, MacBook, main tree)
- Started: Sat 12:05 IST

## Goal

The officer's Hathras question: "what if three times the claim turns up?" Today every demo just says "Not safe", so the tool never shows it can say yes. A ladder turns red/green into a margin: fine at the claim, red from 2x, and where and when it starts.

## Interfaces

- `crowdLadder(layout, scenario, factors = [1, 1.5, 2, 3]) => LadderStep[]`, using the range worker in fast mode. Keep the whole ladder under about 60 s on a laptop; use 4 runs per rung instead of 8 if needed, and say so in `runs`.
- The plan screen shows a small table under the verdict: crowd, crush runs out of runs, minutes at crush risk (range), when it starts and where. One line above it: "Fine up to about 1.5x the claim; from 2x, crush risk at Gate 2 from 6:40 PM" (from the numbers).
- The annexure gets one line under capacity: "At 2x the claim: crush risk in 6 of 8 runs from 6:40 PM at Gate 2".
- Check each demo's verdict at its own numbers. If none is Safe, find one honest case that is (for example Pushkar on an ordinary day with its usual crowd, or Shanti Vihar with its real guest count), and write it in DECISIONS so the video can show the tool saying yes.

## Done when

- [x] Pushkar, Kashi Vishwanath and Shanti Vihar show a ladder
- [x] at least one demo is Safe at its claim, or DECISIONS says why none is
- [x] tests; `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

Built at Sat 12:22: `crowdLadder` / `startLadder` (`src/sim/ladder.ts`, `ladderInWorkers.ts`), 4 seeds per rung on up to four workers (`pool.ts`, shared with Fix it), `LadderPanel` under the verdict, one annexure line (English and Hindi). Checked in a local production build: Pushkar's ladder appears about 46 s after the demo opens (about 31 s after the safe limit), Kashi in about 27 s, Shanti Vihar in about 3 s; no sideways scroll at 375 px; no console errors. On a 2-core machine Pushkar would take a few minutes (not measured). Numbers again: `npx tsx scripts/demo-numbers.ts --quick --ladder`. The print buttons do not wait for the ladder: an annexure printed before it appears has no ladder line.

