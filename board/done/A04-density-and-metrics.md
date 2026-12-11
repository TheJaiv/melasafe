# A04 Density and metrics

- Lane: A (simulation)
- Depends on: A03
- Files: src/sim/metrics.ts, src/sim/metrics.test.ts
- Owner: Aditya (lane A agent)
- Started: 11 Dec 20:11 IST

## Goal

Measure how dangerous a run was.

## Interfaces

- Consumes: `Crowd` (A03), `DENSITY_DANGER`, `Metrics`
- Produces: `densityPerPerson(crowd, grid): Float32Array` (people per m² over the 3 x 3 cells around each person). `MetricsTracker` with `observe(tSec, crowd, grid, carsState?)` and `result(): Metrics` filling every field of `Metrics` (`minutesAboveDanger` uses `DENSITY_DANGER`).

## Done when

- [x] test: 45 people packed into 9 cells gives a density of 5
- [x] test: 3 minutes above danger in a scripted run gives `minutesAboveDanger` = 3
- [x] `npm run check` passes

## Handoff

Done. A07/A08 pass CarsState { jamLengthM, avgDelayMin } to observe(). Density counts only walkable ground, so a narrow lane between walls is measured properly. timeToClearMin is the end of the run if anyone never arrived.

## Result

densityPerPerson and MetricsTracker fill every field of Metrics.
