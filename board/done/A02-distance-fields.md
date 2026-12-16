# A02 Distance fields

- Lane: A (simulation)
- Depends on: A01
- Files: src/sim/field.ts, src/sim/field.test.ts
- Owner: Aditya (lane A agent)
- Started: 11 Dec 20:06 IST

## Goal

For each goal (a gate, the target, the exits), the walking distance from every cell, so each person knows which way to step.

## Interfaces

- Consumes: `Grid` from A01
- Produces: `distanceField(grid: Grid, goals: number[]): Float32Array` (Dijkstra, 8 neighbours, diagonal cost 1.414, blocked or unreachable = `Infinity`). `unreachable(grid, field, from: number[]): number[]` returns the cells in `from` that cannot reach the goals.

## Done when

- [x] test: straight 10 m corridor gives distance 10 at the far end
- [x] test: a cell walled off on all sides is Infinity and `unreachable` lists it
- [x] test: in `exampleTemple` the spawn reaches the darshan target through the gate
- [x] `npm run check` passes

## Handoff

Done. Also exports canStep(grid, col, row, dc, dr). A blocked cell in `from` counts as unreachable.

## Result

distanceField (Dijkstra in metres) and unreachable, with no squeezing between blocked corners.
