# A13 Fix it finds no real gain on the Pushkar demo

- Lane: A (simulation)
- Depends on: A09, B09
- Files: src/sim/fixit.ts (and src/shared/examples.ts only if the demo itself is wrong; note it in DECISIONS.md)
- Owner: Aditya (lane A agent, MacBook)
- Started: Fri 11 Dec 22:15 IST

## Goal

On the Pushkar demo (`pushkarTemple` + `kartikPurnimaMorning`), Fix it should find at least one change the full run marks "Safer" (B09's rule, below). Today none comes close.

## What B09 found (Fri 11 Dec, i5-1235U)

- Baseline full run: peak 8.0 (the `MAX_PER_M2` cap) at about (9, 17), on the main steps `gate-steps`, 99 min at crush risk, clear 150 min, jam 1027 m.
- `findBestFixes` takes 75 to 108 s. Top 3: add-exit on the south wall, move-parking, one-way Brahma Temple Road. Full-run crush minutes move by under 1%, peak stays 8.0.
- Same picture at 3500 walkers: peak 8 at the steps, best fix 87.8 to 87.4 min.
- No widen-gate or split-entry-exit appears in the top 3, although the 4 m main steps are the bottleneck. Worth checking why (candidates skipped, or rejected for more warnings?).
- Peak density cannot show a gain while any cell is full, so B09 judges on time at crush risk too.

## B09's rule (src/app/fixCompare.ts, `SAFER_RULE`)

Safer = full-run score lower AND (peak or minutes at crush risk fall >= 10%) AND time to clear rises <= 10%.

## Done when

- [x] Fix it on the Pushkar demo lists a fix whose full run passes that rule, or DECISIONS.md says why the demo should show "Small gain only"
- [x] `npm run check` passes

## Result

Fix it now also tries widening a gate to 4 times its width (up to 20 m). On Pushkar, "Widen the Main steps from 4 m to 16 m" is the top fix and passes B09's rule in the full run: crush time 99 to 51 min, score 10121 to 5351, clear time unchanged (150).

## Findings

- The gate's 82 people/min/m limit is not what jams the steps. Widening to 5, 6, 7, 8, 9, 10, 12, 14, 15 m changes nothing (crush stays 99 min), and 16, 18, 20, 24, 30 m all give about 50 min, on seeds 42, 7 and 99. A crowd of about 100 (2500 walkers, no cars) to 400 (5000 walkers) wedges against the wall NW of the steps (around x -8 to 4, y 13 to 21) at 8/m2 and never gets in, so crush lasts to the end of the run. Only an opening of 16 m or more takes in that spot.
- No extra 4 m or 8 m gate on any wall within 45 m of the steps helps on the full scenario, nor does entry-only steps plus an exit elsewhere (about 60 runs tried).
- The remaining 51 min is the sanctum (84 m2, 5 min dwell) filling up in the rush (60% of arrivals in 24 min). A layout change cannot fix that, only the scenario or the sanctum size.
- `crowd.ts` was not touched, so the training rows lane C is making stay comparable. The wedge looks like a local minimum in the walking rules (FAN_OUT angle plus full neighbour cells); a follow-up could look at it.

## Handoff

Done. Candidates and tests are in `src/sim/fixit.ts` and `src/sim/fixit.test.ts`. Check: `npx vitest run src/sim/fixit.test.ts`. `findBestFixes` on Pushkar takes about 80 s on lane A's Mac.
