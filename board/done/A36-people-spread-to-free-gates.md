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

- [x] a test: two gates 30 m apart on one road, arrivals from one end; with spreading on, both gates carry people and peak density falls; with it off, the result is exactly as before
- [x] the Chinnaswamy layout with spreading on uses more of the Queen's Road gates (report which, for C18)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

`Scenario.spreadToFreeGates` works, off by default. All 12 demos (Chinnaswamy included) give byte-identical results with it off, compared by a hash of every frame against the engine before this change.

- K is 2, from a sweep on the two-gate road (2,500 people in 5 minutes): at 0.5 the far gate takes 19% of the people, at 1 36%, at 2 43%, at 4 45%; at 8 people overshoot and clear later. Looking again every 10 s or 60 s instead of 30 s changes little.
- **Peak density does not fall** (the task expected it to). A gate with more people than it can pass packs to the model's ceiling at its mouth either way. What falls: time at crush risk 13.4 to 7.5 min, clearing 14.4 to 8.9 min, and the most people packed at one moment by over 20%. The test checks those.
- Chinnaswamy, old arrival shares, ticket checks, seed 2025 (minutes at crush density within 25 m, off then on): G1 201, 188. G2 119, 119. G3 44, 109. G4 0, 105. G5 0, 103. G6 0, 104. G7 66, 122. G8 129, 129. G9 203, 195. G17 30, 32. G18 0, 0. G19 0, 0. G20 0, 12. G21 134, 102. So all nine Queen's Road gates are used, Gate 6 included, but Gates 4 and 5, where nobody reported a crush, are flagged too. The most people packed at Gate 1 falls from 5,788 to 1,901.
- Speed there: 67 s off, 83 s on (24% more).
- For C18: the Chinnaswamy run warns that "27,707 people had no way through" (40,000 with spreading). Those are people who got in: after 5 minutes inside they try to leave, and the layout has only entry gates. A target with a capacity (A37) keeps them inside, so the warning goes.
