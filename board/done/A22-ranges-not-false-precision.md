# A22 Ranges, not false precision

- Lane: A (simulation)
- Depends on: none
- Files: src/sim/range.ts (new), src/sim/range.test.ts (new), src/sim/index.ts, src/sim/worker.ts
- Owner: Aditya (lane A agent, MacBook, worktree melasafe-a)
- Started: Sat 09:25 IST

## Goal

"51 minutes at crush risk" claims a precision the model does not have, and the peak sits at the model's own ceiling (8 per m²). Report how the answer moves across runs, and say plainly when a number is at the model's limit.

## Interfaces

- Produces: `simulateRange(layout: Layout, scenario: Scenario, opts?: { runs?: number }): RunRange` and `simulateRangeInWorker(...)`. `RunRange` is in src/shared/types.ts.
- Default 8 fast runs: 4 seeds at the given crowd, 2 at 80% and 2 at 120% (walkers, cars and two-wheelers scaled together).
- `peakAtCap` is true when any run's peak reaches `MAX_PER_M2`.
- `buildEventPlan` (A18) puts the range on `EventPlan.range` when given one.

## Done when

- [x] test: same inputs give the same range twice
- [x] test: a crushing layout gives `crushRuns` > 0 and a calm one gives 0
- [x] Pushkar takes under 40 s in the worker (write the time under Result)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

`simulateRange` and `simulateRangeInWorker` (src/sim/range.ts, rangeInWorker.ts, rangeWorker.ts), exported from `src/sim/index.ts`. `buildEventPlan` takes `opts.range` and puts it on `EventPlan.range`. 8 fast runs: seeds `scenario.seed + k`, crowd 1.0 four times, 0.8 and 1.2 twice each; `runs` may be changed, and the pattern repeats past 8. `crushRuns` counts runs with 1 minute or more at the danger density (the same rule as the verdict). `peakAtCap` is true when a peak reaches 7.85 (the density is averaged over 3 x 3 cells, so one person short of a full block reads 7.89). **Pushkar: 25 s for the 8 runs on this Mac, in Node (the worker does the same work)**, under the 40 s target. Pushkar result: 8 of 8 runs crush, 98 to 99 minutes at crush risk, jam 328 to 1,117 m, peak at the ceiling. So the honest line for Pushkar is "about 100 minutes, the model's maximum for a 2-hour morning", not "99.5". UI (lane B): show `minutesAboveDanger` as a range, and "8 or more (model limit)" when `peakAtCap`.

