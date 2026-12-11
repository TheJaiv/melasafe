# A21 Hidden constants become inputs

- Lane: A (simulation)
- Depends on: none
- Files: src/sim/traffic.ts, src/sim/crowd.ts, src/sim/grid.ts, src/shared/society.ts, src/shared/examples.ts, tests
- Owner: Jaiv (lane C agent, MacBook), per DECISIONS Sat 00:15
- Started: Sat 12 Dec 00:18 IST

## Goal

Results swing on two numbers the user never sees: 60% of cars drop people off and leave (`DROPOFF_SHARE`), and everyone spends 5 minutes at the target (`DWELL_SEC`). Make them inputs with sensible defaults, so the society demo shows parking overflow and the temple demo models darshan as a queue.

## Interfaces

- `Scenario.dropoffShare` (optional, default 0.6) replaces the constant. Society demo: 0.1 (guests stay for the party), so 120 cars meet 70 spaces and overflow shows.
- `LayoutElement.throughputPerMin` on a target (optional). When set, the target serves that many people per minute; the rest wait in front of it (queue at its entrance), and dwell stays as now once inside. When absent, behaviour is unchanged. Pushkar: set a value and write in DECISIONS.md where it comes from, or that it is an assumption.
- Both fields are already in src/shared/types.ts.

## Done when

- [x] test: society demo with `dropoffShare` 0.1 gives `overflowCars` > 0 (`src/sim/inputs.test.ts`: 82 overflow; with 0.9, fewer parked and none over)
- [x] test: a target with `throughputPerMin` 30 and 600 arrivals in 5 minutes keeps a queue for about 20 minutes, and nobody inside the target exceeds the served count (never more than 30 a minute plus one; queue still there at 15 min, gone by 25)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 00:23: done. `traffic.ts`: `DEFAULT_DROPOFF_SHARE` 0.6, read from `scenario.dropoffShare`. `grid.ts`: `targetEntry` (edge cells of each rate-limited target) and `targetRates`. `crowd.ts`: one allowance per target (`targetPass`), refilled each step like gates, spent only when someone walking in steps onto the target from outside, including when they swap places with someone leaving (that leak let 2 extra in during the test); cells round a target's edge count as near a gate, so a waiting queue re-checks as the allowance refills.
- With no `throughputPerMin` set, results are unchanged (all earlier tests pass as they were).
- Lane A's A13 Pushkar test is rewritten: with darshan as a queue, the road reversal no longer helps (DECISIONS.md). Pushkar's sanctum is 40 a minute, an assumption.

## Result

`dropoffShare` and `throughputPerMin` are inputs: the society parking overflows (82 cars) and Pushkar's darshan is a queue at 40 a minute (an assumption), which now dominates its crush risk.
