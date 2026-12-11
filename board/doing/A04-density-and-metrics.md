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

- [ ] test: 45 people packed into 9 cells gives a density of 5
- [ ] test: 3 minutes above danger in a scripted run gives `minutesAboveDanger` = 3
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
