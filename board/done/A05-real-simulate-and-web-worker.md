# A05 Real simulate() and Web Worker

- Lane: A (simulation)
- Depends on: A04
- Files: src/sim/index.ts, src/sim/engine.ts, src/sim/worker.ts, src/sim/runInWorker.ts
- Owner: Aditya (lane A agent)
- Started: 11 Dec 20:12 IST

## Goal

Replace the mock: `simulate()` runs the real crowd (cars come in A08), and the app can run it off the main thread.

## Interfaces

- Consumes: A01 to A04
- Produces: `simulate(layout, scenario, options): SimResult` (same signature as now). `runInWorker(layout, scenario, options, onProgress?: (fraction: number) => void): Promise<SimResult>` in runInWorker.ts, which posts to worker.ts (`new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })`) and transfers the Float32Arrays. Keep `mockSimulate` exported.

## Done when

- [x] test: `simulate(exampleTemple, exampleEveningRush)` returns frames and a peakDensity above 0
- [x] the example rush run turns the gate area red (peakDensity >= 5) - if not, tune the gate width or arrivals in examples.ts with a note in DECISIONS.md
- [x] `npm run check` passes

## Handoff

Done. Lane B's useSimulation picks up runInWorker by itself. Show result.warnings (new optional field) when present, e.g. walls drawn closed. With fast: true there are no frames. When someone leaves, the last person takes their index, so snap rather than glide a dot that jumps more than a few metres. Gates pass at most 82 people per metre per minute, so gate width matters. For A08: engine.ts is the loop; addPerson(crowd, grid, cell, WALKING_IN) plus crowd.waiting++ adds a car passenger; tracker.observe takes CarsState.

## Result

simulate() runs the real crowd, and runInWorker() runs it off the main thread (about 0.3 s for the example).
