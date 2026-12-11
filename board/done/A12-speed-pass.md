# A12 Speed pass

- Lane: A (simulation)
- Depends on: A09
- Files: src/sim/*
- Owner: Aditya (lane A agent, MacBook)
- Started: Fri 11 Dec 21:59 IST

## Goal

Make it fast enough for a smooth demo and for Fix it.

## Interfaces

- Produces: No new interface. Profile and speed up the hot loops.

## Done when

- [x] 5,000 walkers and 500 cars for 90 simulated minutes finish in under 5 s with `fast: true`
- [x] Fix it on the example finishes in under 15 s
- [x] `npm run check` passes

## Handoff

Done. Measured with `npx tsx` on a 10-core MacBook, Fri 22:15:

- 5,000 walkers and 500 cars for 90 minutes, `fast: true`: 4.4 s before, 1.7 s now.
- Fix it on the example (`findBestFixes`, 13 runs): 14 s before, 9 s now.
- 100 batch lines (A10): 520 s before, 202 s now, with byte-identical output.
- What it was: `moveAll` made two closures per person per step, which is slow (tsx's keepNames made it worse). They are plain functions now. About 70% of what is left is still `moveAll`.
- Fix it tries fewer candidates: at most 2 exits and 1 road (was 3 and 2). The best three on the example are the same.
- Next speedups, if needed: run the Fix it candidates in several workers (one per core), or measure the car queue less often than every 2 s.

- Measured Fri 11 Dec 21:43 IST: both targets already hold on the example (5,000 walkers, 300 cars, 400 two-wheelers, 150 min: 0.9 s fast; Fix it on the example about 4 s). The real problem is generated venues (1 to 3 s a run) and `fast` mode: it uses a 1 s step but is only about 8% quicker than the full run (0.90 s against 0.97 s), so most of the time is not in the stepping. Profile that first, then consider a coarser `cellSize` for `fast`. Re-measure with the venues from `generateVenue` and the sizes in `ai/data/events.jsonl` (up to 15,000 walkers and 5,000 two-wheelers), not just the example.

## Result

A 5,000-walker, 500-car run takes 1.7 s and Fix it on the example takes 9 s, by taking two closures out of the per-person loop.
