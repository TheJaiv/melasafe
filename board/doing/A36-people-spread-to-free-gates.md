# A36 People spread to the next free gate instead of queueing at the nearest

- Lane: A (simulation), next after A33 and before A35. An exception to the freeze (DECISIONS 17:05).
- Depends on: nothing
- Files: src/sim/crowd.ts, src/sim/field.ts (a weighted field), src/sim/engine.ts, src/shared/types.ts (one optional Scenario field), src/app/scenario.ts (the app's default), tests
- Owner: Jaiv (lane C agent, running lane A too)
- Started: Sat 19:33

## Goal

Jaiv, on the Chinnaswamy demo: "see poeple have lined up at gate 11 instead they can move forward and go thorugh gate 10 also but they are stacking at gate 11". The engine works out each person's route once, at the start (`crowdFields` in engine.ts), to the nearest gate by walking distance, and never changes it. So a gate jams while the next gate along the same road stands empty. The reviews named this as the reason the back-test misses Gate 6.

## Interfaces

- `Scenario.spreadToFreeGates?: boolean`.
- When true, the target field is worked out again every 30 s of simulated time with a crowding cost. A cell costs `1 + K * max(0, density - 2)` metres, with K about 2 (pick it from a test, and say what you picked). People then pick the gate whose walk plus queue is shortest, as people do when they see a long line and a free gate 50 m on.
- When false or unset, nothing changes, so every existing number (demos, back-tests, /validation, tests) stays the same.
- The app's default scenario for new plans sets it to true. The demos keep their own scenarios as they are until they are measured again.
- Speed: on Chinnaswamy (326,000 cells, 40,000 people) the recomputing must add under about 50% to a run. Recompute less often if needed.
- "How we got this": one line, "People switch to a less crowded gate when the walk there is shorter than the wait (an assumption)."

## Done when

- [ ] a test: two gates 30 m apart on one road, arrivals from one end; with spreading on, both gates carry people and peak density falls; with it off, the result is exactly as before
- [ ] the Chinnaswamy layout with spreading on uses more of the Queen's Road gates (report which, for C18)
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
