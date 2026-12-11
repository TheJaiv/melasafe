# A14 Safe crowd limit

- Lane: A (simulation)
- Depends on: none
- Files: src/sim/safeLimit.ts (new), src/sim/safeLimit.test.ts (new), src/sim/index.ts, src/sim/worker.ts, src/sim/runInWorker.ts
- Owner:
- Started:

## Goal

The first number an organiser or the police ask for: how many people this layout holds safely at once.

## Interfaces

- Produces: `expectedPeople(scenario: Scenario): number`: walkers plus people in cars and on two-wheelers, counted the way `traffic.ts` counts them. `EventPlan.expectedPeople` uses this.
- Produces: `safeLimit(layout: Layout, scenario: Scenario): { people: number; runs: number }` and `safeLimitInWorker(layout: Layout, scenario: Scenario): Promise<{ people: number; runs: number }>`.
- Method: scale `walkers`, `cars` and `twoWheelers` by one factor f (rounded; keep `peoplePerCar`, times and seed). "Safe" means `metrics.minutesAboveDanger === 0` in a fast run. Binary search f in [0.05, 4] with at most 7 runs. `people` is `expectedPeople` of the scenario at the largest safe f. If f = 0.05 is already unsafe, return 0: the layout itself is the problem.

## Done when

- [ ] test: for a scenario that crushes, the returned limit is below its expected people, the scenario scaled to that limit has 0 minutes above danger, and 1.3 times the limit has more than 0
- [ ] test: same inputs give the same number twice
- [ ] the Pushkar demo takes under 30 s in the worker (write the measured time under Result)
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
