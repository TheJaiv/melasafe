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

- [ ] test: wall cells are blocked and gate cells on the same wall are open
- [ ] test: `exampleTemple` gives a 300 x 300 grid with non-empty gate, target and spawn cells
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
