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

- [ ] 5,000 walkers and 500 cars for 90 simulated minutes finish in under 5 s with `fast: true`
- [ ] Fix it on the example finishes in under 15 s
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Measured Fri 11 Dec 21:43 IST: both targets already hold on the example (5,000 walkers, 300 cars, 400 two-wheelers, 150 min: 0.9 s fast; Fix it on the example about 4 s). The real problem is generated venues (1 to 3 s a run) and `fast` mode: it uses a 1 s step but is only about 8% quicker than the full run (0.90 s against 0.97 s), so most of the time is not in the stepping. Profile that first, then consider a coarser `cellSize` for `fast`. Re-measure with the venues from `generateVenue` and the sizes in `ai/data/events.jsonl` (up to 15,000 walkers and 5,000 two-wheelers), not just the example.

## Result
