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

- [ ] test: same inputs give the same range twice
- [ ] test: a crushing layout gives `crushRuns` > 0 and a calm one gives 0
- [ ] Pushkar takes under 40 s in the worker (write the time under Result)
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
