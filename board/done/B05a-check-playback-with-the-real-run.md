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

- [x] the real run on the example shows the jam on the road and the red gate
- [x] it still plays at about 60 fps with the real number of people
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 11 Dec 23:55, lane B: done. Real Pushkar run (APP_SIM_OPTIONS): up to 2,243 people and 178 cars in a frame. Live site in real Chrome (1536 px, dpr 1.25): 60 fps at 16x across the peak, worst frame 18 ms. Headless Edge with software GL gives 10 to 17 fps; that is the GPU-less renderer, not the app. Road load reaches 1.0 at 1:07:30 on the temple road (red, queue of cars); the gate and sanctum show red and dark red from about 50 min. No playback code change needed.
- Added on the user's request: a map key (`src/app/MapLegend.tsx`, `legend.ts` + test): blue line = gate, the way in and out (or counts of in-only/out-only gates), black dots = where people come from with their names, where they go, walls, parking, drop-off, the simulated area, and while a run plays the crowd and road colours. Name tags beside each entry point on the map. Collapsed by default under 720 px.

## Result

Playback of the real run shows the red gate and the jammed road at 60 fps in a real browser; the map now has a key and named entry points.
