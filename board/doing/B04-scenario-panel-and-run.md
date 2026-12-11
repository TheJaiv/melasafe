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

- [ ] Run on the example gives a result and a progress bar
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
