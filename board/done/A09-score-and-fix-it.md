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

- [x] test: `applyFix` widen-gate doubles the gate width and leaves the input layout unchanged
- [x] test: split-entry-exit adds a second gate with role exit
- [x] test: on `exampleTemple` with the rush scenario the best fix scores lower than the original
- [x] `npm run check` passes

## Handoff

Done. For B09 and A10:

- In the app call `findFixesInWorker(layout, scenario, k = 3, onProgress)` from `src/sim` (it takes about 6 to 15 s on the example). `findBestFixes(layout, scenario, k, onProgress?)` is the same thing without a worker, for scripts and tests. `score`, `candidateFixes` and `applyFix` are exported from `src/sim/index.ts` too.
- `findBestFixes` returns only layouts that beat the original, best first, **at most one per `FixKind`**, so the list can be short or empty ("no better layout found"). It skips a candidate that adds warnings (people stuck, cars with no road), since that would hide people rather than help them. Each `FixResult.layout` is the full changed layout; its metrics come from a fast run, so B09 re-runs it with frames for the compare view.
- On the example rush: baseline score 4241 (40 min at crush risk, 1,080 m queue). Widen gate gives 163, splitting entry and exit 167, adding an exit 163, making Temple Road one-way towards the west 3676. Moving the drop-off or parking, barriers and closing a lane make it worse or no better.
- **The car queue does not improve with any fix.** One drop-off blocks one lane for 30 s per car, so 180 cars need 90 minutes, as long as the run. A lane-count or one-way change does not add drop-offs. If we want a Fix it that cuts the jam, we need a fix kind that adds a drop-off (not in `FixKind` yet, which is shared).
- `close-lane` and `move-*` lose on the example but can win on other venues, so they stay in the candidate list.

## Result

score() ranks a run, candidateFixes() lists up to about 20 changes, applyFix() makes one, and findBestFixes() runs them all and returns the best of each kind. On the example rush the best fix cuts the score from 4241 to 163.
