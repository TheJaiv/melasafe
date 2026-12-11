# A09 Score and Fix it

- Lane: A (simulation)
- Depends on: A08
- Files: src/sim/score.ts, src/sim/fixit.ts, src/sim/fixit.test.ts
- Owner: Aditya (lane A agent, MacBook)
- Started: Fri 11 Dec 21:38 IST

## Goal

Find the best few changes to a layout.

## Interfaces

- Consumes: `simulate` (A08), `Fix`, `FixResult`, `Metrics`
- Produces: `score(m: Metrics): number` = 100 x minutesAboveDanger + 10 x max(0, peakDensity - 3) + 0.05 x maxJamLengthM + timeToClearMin (lower is safer). `candidateFixes(layout): Fix[]` (up to about 20, only the `FixKind` list), `applyFix(layout, fix): Layout` (pure, returns a copy), `findBestFixes(layout, scenario, k = 3): FixResult[]` using `simulate` with `fast: true`.

## Done when

- [ ] test: `applyFix` widen-gate doubles the gate width and leaves the input layout unchanged
- [ ] test: split-entry-exit adds a second gate with role exit
- [ ] test: on `exampleTemple` with the rush scenario the best fix scores lower than the original
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
