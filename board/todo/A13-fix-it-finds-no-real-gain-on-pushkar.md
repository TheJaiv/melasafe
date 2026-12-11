# A13 Fix it finds no real gain on the Pushkar demo

- Lane: A (simulation)
- Depends on: A09, B09
- Files: src/sim/fixit.ts (and src/shared/examples.ts only if the demo itself is wrong; note it in DECISIONS.md)
- Owner:
- Started:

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

- [ ] Fix it on the Pushkar demo lists a fix whose full run passes that rule, or DECISIONS.md says why the demo should show "Small gain only"
- [ ] `npm run check` passes
