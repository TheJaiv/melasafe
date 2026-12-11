# A03 Walking crowd

- Lane: A (simulation)
- Depends on: A02
- Files: src/sim/rng.ts, src/sim/crowd.ts, src/sim/crowd.test.ts
- Owner: Aditya (lane A agent)
- Started: 11 Dec 20:10 IST

## Goal

People appear at spawn points over the arrival window, walk down the distance field to their goal, and slow down as it gets crowded.

## Interfaces

- Consumes: `Grid` (A01), `distanceField` (A02), `Scenario`
- Produces: `mulberry32(seed: number): () => number` in rng.ts. `createCrowd(grid, scenario, rng): Crowd` and `stepCrowd(crowd, grid, fields, dtSec): void`, with `Crowd = { x: Float32Array; y: Float32Array; goal: Uint8Array; state: Uint8Array; count: number }`. Speed = 1.34 m/s x clamp(1 - density / 8, 0.05, 1). At most 8 people per 1 m cell. Arrivals: `normal` = even spread across the window; `rush` = 60% arrive in the middle fifth of the window; `exit-all` = everyone starts on the target cells and walks to `exitCells`. People who reach the target leave after a dwell of 5 minutes, through an exit.

## Done when

- [ ] test: same seed gives identical positions after 100 steps
- [ ] test: one person in an empty corridor moves about 1.34 m per second
- [ ] test: no cell ever holds more than 8 people
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
