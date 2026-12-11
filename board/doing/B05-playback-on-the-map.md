# B05 Playback on the map

- Lane: B (app)
- Depends on: B04
- Files: src/app/PlaybackLayer.tsx, src/app/Timeline.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 21:07 IST

## Goal

Watch the run: dots for people, dots for cars, roads coloured by traffic.

## Interfaces

- Consumes: `SimResult`, `Frame`, `DENSITY_*`
- Produces: A canvas over the map, redrawn per frame with `map.project`. People coloured by `peopleDensity` using the bands (green < 3, amber 3-5, red >= 5, dark red >= 7); cars as small dark squares; road segments coloured by `roadLoad` (green < 0.5, amber < 0.8, red otherwise). Timeline with play, pause, speed 1x / 4x / 16x and a scrubber showing the clock time.

## Done when

- [ ] the mock run plays smoothly with 500 dots
- [ ] the real run (after A08) shows the jam and the red gate
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
