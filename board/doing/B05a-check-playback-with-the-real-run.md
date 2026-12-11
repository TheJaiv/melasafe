# B05a Check playback with the real run

- Lane: B (app)
- Depends on: B05, A08
- Files: src/app/PlaybackLayer.tsx, src/app/Timeline.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 23:30 IST

## Goal

Split from B05: once A08 makes people and cars run together, check the playback shows them properly.

## Interfaces

- Consumes: the real `SimResult` from `runInWorker`
- Produces: fixes to playback if anything looks wrong (dot size, colours, road load, speed of a 2 s frame step).

## Done when

- [ ] the real run on the example shows the jam on the road and the red gate
- [ ] it still plays at about 60 fps with the real number of people
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
