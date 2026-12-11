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

- [ ] test: straight 10 m corridor gives distance 10 at the far end
- [ ] test: a cell walled off on all sides is Infinity and `unreachable` lists it
- [ ] test: in `exampleTemple` the spawn reaches the darshan target through the gate
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
