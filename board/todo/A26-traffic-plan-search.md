# A26 Traffic plan: find and test closures, diversions and an emergency lane

- Lane: A (simulation); lane D may take it
- Depends on: A25, A23 (reuse close-road-shuttle)
- Files: src/sim/trafficPlan.ts (new), src/sim/trafficPlan.test.ts (new), src/sim/index.ts, src/sim/worker.ts
- Owner:
- Started:

## Goal

Draft the traffic advisory police publish before big events, and prove it with the simulator: closed roads, one-way loops, no-parking stretches, a diversion for through traffic, remote parking with a shuttle, and a lane kept clear for ambulances.

## Interfaces

- Produces: `findTrafficPlan(layout: Layout, scenario: Scenario): TrafficPlan` and `findTrafficPlanInWorker(...)`. Types are in src/shared/types.ts.
- Candidates, at most about 12 runs in all, fast runs:
  - close to vehicles the segments within 150 m of the target that carry the most people on foot;
  - one-way loops on pairs of parallel streets near the venue;
  - no parking on the segments that jam first;
  - a diversion for through traffic around the closed area (shortest path that avoids it);
  - remote parking at the edge node on the biggest road, with a shuttle stop at the nearest open node to the target, every 10 minutes;
  - an emergency route: the fastest path from the ambulance's start to the venue, kept clear (one lane less for others, free speed for the ambulance).
- Keep a change only if it lowers the ambulance time or the jam without raising crush minutes. `before` and `after` come from full runs.

## Done when

- [ ] on Pushkar, the plan cuts the ambulance time or the jam length, and its full run is not less safe for people on foot
- [ ] tests on a small grid of streets
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
