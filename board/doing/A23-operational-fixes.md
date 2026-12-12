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
  - `close-road-shuttle`: close a road segment to cars, park them at a remote lot (an edge node) and bring people by shuttle to a stop; params `{ segmentId, stopNodeId }`.
- Candidates are sized from the layout and A14's safe limit, at most 3 of each kind.
- B09's Safer rule applies unchanged; for metering fixes, time to clear may rise by the extra waiting (as A19 allows).

## Done when

- [ ] Fix it on Pushkar lists at least one of these fixes whose full run passes the Safer rule
- [ ] tests for each kind on a small layout
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
