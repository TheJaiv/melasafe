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

- [ ] test: `simulate(exampleTemple, exampleEveningRush)` returns frames and a peakDensity above 0
- [ ] the example rush run turns the gate area red (peakDensity >= 5) - if not, tune the gate width or arrivals in examples.ts with a note in DECISIONS.md
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
