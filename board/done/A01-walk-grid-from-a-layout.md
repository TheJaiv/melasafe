# A01 Walk grid from a layout

- Lane: A (simulation)
- Depends on: none
- Files: src/sim/grid.ts, src/sim/grid.test.ts
- Owner: Aditya (lane A agent)
- Started: 11 Dec 20:04 IST

## Goal

Turn a Layout into a grid of 1 m cells the crowd can walk on.

## Interfaces

- Consumes: `Layout`, `Vec2` from `src/shared/types.ts`
- Produces: `buildGrid(layout: Layout, cellSize: number): Grid` where `Grid = { w: number; h: number; cell: number; origin: Vec2; blocked: Uint8Array; gateCells: Record<string, number[]>; targetCells: number[]; spawnCells: number[]; exitCells: number[] }`. `origin` is `layout.walkArea.min`; cell index = `row * w + col`. Walls and barriers block every cell their polyline crosses; stalls block their polygon; gates re-open the cells along the gate line. `exitCells` = gate cells with role `exit` or `both`.

## Done when

- [x] test: wall cells are blocked and gate cells on the same wall are open
- [x] test: `exampleTemple` gives a 300 x 300 grid with non-empty gate, target and spawn cells
- [x] `npm run check` passes

## Handoff

Done. Also exports cellAt(grid, p) (-1 outside the grid) and cellCentre(grid, i). Gotchas: a gate opens walls and barriers within 1 m of its line; a spawn outside the walk area moves to the nearest edge cell; walkers must not cut blocked corners diagonally (A02).

## Result

buildGrid turns a Layout into 1 m cells, with walls that don't leak diagonally and gates that honour width.
