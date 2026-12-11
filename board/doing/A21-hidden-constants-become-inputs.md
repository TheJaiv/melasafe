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

- [ ] test: society demo with `dropoffShare` 0.1 gives `overflowCars` > 0
- [ ] test: a target with `throughputPerMin` 30 and 600 arrivals in 5 minutes keeps a queue for about 20 minutes, and nobody inside the target exceeds the served count
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
