# B04 Scenario panel and Run

- Lane: B (app)
- Depends on: B01
- Files: src/app/ScenarioPanel.tsx, src/app/useSimulation.ts
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 21:01 IST

## Goal

Say how many people and cars come, and when, then run.

## Interfaces

- Consumes: `Scenario`, `simulate` / `runInWorker`
- Produces: Form bound to `Scenario` with presets Normal day, Sudden rush and Everyone leaves. `useSimulation()` calls `runInWorker` (A05) when it exists, otherwise `simulate`, and shows progress. Shows "mock" while the sim lane still returns mock data (`peakDensity === 6 && maxJamLengthM === 400` is the mock).

## Done when

- [x] Run on the example gives a result and a progress bar
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 22:00 (Shrey): done. `src/app/scenario.ts` (presets Normal day / Sudden rush / Everyone leaves, `normalizeScenario`, `isMockMetrics`, `densityBand`; tested), `src/app/useSimulation.ts`, `src/app/ScenarioPanel.tsx` (exports `ScenarioPanel` for the Scenario step and `RunPanel` for the Run step). Scenario state lives in `App.tsx`, saved to localStorage key `melasafe.scenario.v1`; the run uses `editor.layout`.
- Worker switch: `useSimulation` finds `src/sim/runInWorker.ts` with `import.meta.glob`, so it builds before A05 lands and uses the worker as soon as that file exists (export name `runInWorker`, A05 signature). Until then it calls `simulate` on the page, which is the mock. Lane A: once `simulate` is real, it must not run on the page with 2,500 walkers, so please ship `runInWorker.ts` in the same push.
- Checked in Chrome: Everyone leaves preset hides the arrival fields; Run shows the "Mock data" note, peak 6.0 people/m² crush risk, 61 frames, no console errors. Also tested with a temporary local `runInWorker.ts` (not committed): the progress bar fills, Stop shows, and the summary says "ran in the background".
- For B05/B06: `sim.state` in `App.tsx` holds `{ status: 'done', result }` with the frames and metrics.

## Result

Scenario presets and fields, Run with progress bar, headline metrics with a mock label; switches to the A05 worker automatically.
