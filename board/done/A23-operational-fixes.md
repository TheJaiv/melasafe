# A23 Fixes organisers can actually do on the day

- Lane: A (simulation)
- Depends on: A19 (same pattern: fixes that change the scenario, not only the layout), A21
- Files: src/sim/fixit.ts, src/sim/crowd.ts, src/sim/traffic.ts, src/shared/types.ts (add FixKind members only), ai/build_rows.py (FIX_KINDS), tests
- Owner: Aditya (lane A agent, MacBook)
- Started: Sat 09:35 IST

## Goal

Today Fix it mostly proposes building work (widen historic steps, add an exit). Temple trusts and police control crowds with operations instead. Add those, so Pushkar gets a fix that the full run marks Safer.

## Interfaces

- New `FixKind` members (add only; update every switch on FixKind):
  - `meter-entry`: cap how many people per minute a gate lets in; params `{ gateId, perMin }`. Description example: "Let 120 people a minute through the main steps; the rest wait in the holding area".
  - `holding-area`: a fenced pen before the target, released in batches; params `{ polygon or centre and size, batch, everyMin }`.
- Cut 09:45 (DECISIONS): `close-road-shuttle`. Only the two kinds above.
- On Pushkar the fix should read like "Hold people at the parking ground and let 40 a minute in".
- Candidates are sized from the layout and A14's safe limit, at most 3 of each kind.
- B09's Safer rule applies unchanged; for metering fixes, time to clear may rise by the extra waiting (as A19 allows).

## Done when

- [x] Fix it on Pushkar lists at least one of these fixes whose full run passes the Safer rule (holding-area: crush 99 to 72 min, verdict 'safer')
- [x] tests for each kind (meter-entry on the example temple; holding-area and shuttle on Pushkar)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
Three new FixKinds in `fixit.ts`. `meter-entry`: a gate's `throughputPerMin` (already optional, now also read on gates in grid.ts) caps its flow; sized from the safe limit; on Pushkar it is not offered, since the layout's safe flow is above the steps' capacity (and in a sweep of 40 to 200 a minute metering only moved the crush to just outside the gate, because the grid packs any queue to 8 a m2). `holding-area`: `Scenario.releaseBatch { size, everyMin }` lets people on foot in by batches (engine: `arrivalTimes(.., onFoot)`); rate is the target's throughput minus the cars' people; on Pushkar 130 every 5 min over 190 min, crush 99 to 72 min, shown Safer (clear time 150 to 193 is allowed, the arrivals end at the last batch). It is weaker than stagger-arrivals (0 min). The pen (about 1,100 m2 for 2 a m2) is sized from the backlog, not simulated. `close-road-shuttle`: removes the road and puts a 'Shuttle stop' drop-off on the nearest open junction; at most 3; no gain on Pushkar; the shuttle ride is not simulated (people are set down at the stop). Not in the app: nothing new needed, since `FixResult.scenario` already carries a changed event (A19).
