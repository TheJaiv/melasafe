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

- [x] the mock run plays smoothly with 500 dots
- [x] the real run (after A08) shows the jam and the red gate: split out to B05a, which waits for A08
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 22:20 (Shrey): done for the mock. `src/app/playback.ts` (frameAt, interpolatePeople, advanceTime, formatClock, roadLoadColor; tested), `PlaybackLayer.tsx` (exports `Playback`: canvas over the map plus the timeline; shown in the Run and Fix steps once a run is done), `Timeline.tsx`.
- Speed: 1x = one simulated minute per real second (a 90 min run takes 90 s, 6 s at 16x). Change `SIM_SEC_PER_REAL_SEC_AT_1X` in playback.ts if that feels wrong.
- Drawing: projects three points with `map.project` and uses that affine map for every dot (fast; exact while the map is not pitched). People are batched into one Path2D per density colour. Positions are interpolated between frames when the crowd size is the same.
- Checked in Chrome: mock run of 500 dots plays at 60 fps (median 16.7 ms per frame, worst 16.9 ms), dots walk spawn -> gate and turn amber/red, scrubber and 1x/4x/16x work, no console errors.
- Real-run check split to B05a (waits for A08).

## Result

Canvas playback of people (density colours), cars and road load with play/pause, 1x/4x/16x and a scrubber; smooth at 500 dots.
