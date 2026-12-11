# A25 Through traffic and the ambulance check

- Lane: A (simulation); lane D, or lane C while its batch runs, may take it
- Depends on: none
- Files: src/sim/traffic.ts, src/sim/ambulance.ts (new), src/sim/ambulance.test.ts (new), src/sim/engine.ts
- Owner:
- Started:

## Goal

The review found the traffic model has no ordinary traffic, so closures and diversions cannot show their cost. And the one number everyone understands is missing: how long an ambulance takes to reach the venue at the worst moment.

## Interfaces

- `Scenario.throughTrafficPerHour` (in types.ts): cars that enter at one edge node and leave at another, picked with weights by road kind (primary and secondary first), spread evenly over the run. They follow the same road rules and queues as event cars.
- `SimResult.ambulance` (in types.ts): at the minute the road load near the venue peaks, send one ambulance from the edge node on the biggest road to the road node nearest the target. It drives at free speed where a road is under 80% full, at the slow speed otherwise, and waits in a queue like everyone else unless its segment is on an emergency route (A26). Report its minutes and the free-flow minutes for the same path. `minutes` is null if no path exists.
- Through cars count in `maxJamLengthM`; add their average delay for A26's `throughDelayMin`.

## Done when

- [ ] test: through traffic on an empty network has almost no delay, and on a jammed one it does
- [ ] test: the ambulance takes longer at peak than at free flow, and gets no path when every road to the venue is closed
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
