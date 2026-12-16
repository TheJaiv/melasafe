# A15 Parking fill report

- Lane: A (simulation)
- Depends on: none
- Files: src/sim/traffic.ts, src/sim/engine.ts, src/sim/traffic.test.ts (or a new test file)
- Owner: Aditya (lane A agent, MacBook)
- Started: Fri 23:08 IST

## Goal

Say how full each parking lot gets, when it fills up, and how many vehicles find no space. The event plan turns this into "Parking A is full by 7:20 PM, send cars to Parking B" and "40 cars will not fit".

## Interfaces

- Produces: `SimResult.lots` (one `LotReport` per parking element, in layout order) and `SimResult.overflowCars`. Both types are already in `src/shared/types.ts`.
- `carsParked` counts vehicles the way `traffic.ts` fills a lot's capacity today. `fullAtSec` is the first time its spaces left reach 0. `overflowCars` counts vehicles that wanted a lot but found every lot full (they go to a drop-off or are stranded, as today).
- Fill both in fast runs too; it is cheap, and A14 and the batch runner may use them.

## Done when

- [x] test: one lot with capacity 10 and enough cars: `fullAtSec` is set and `overflowCars` > 0
- [x] test: with two lots, the farther one gets cars only after the nearer one is full
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

`runSimulation` now returns `lots` (one `LotReport` per parking element, layout order, fast runs too) and `overflowCars`. `carsParked` is spaces used, rounded (a two-wheeler is 0.3); `fullAtSec` is set when not even a two-wheeler fits; `overflowCars` counts each vehicle once that wanted a lot and found every reachable lot full (drop-off cars are not counted). Code in `lotReports` in `src/sim/traffic.ts`.
