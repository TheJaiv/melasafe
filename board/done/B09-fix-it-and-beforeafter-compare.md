# B09 Fix it and before/after compare

- Lane: B (app)
- Depends on: A09, B05
- Files: src/app/FixPanel.tsx, src/app/Compare.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 21:48 IST

## Goal

Press Fix it, see the best options, compare one with the original side by side.

## Interfaces

- Consumes: `findBestFixes`, `FixResult`
- Produces: Calls `findBestFixes` (in a worker if slow). Lists the top 3 with their description and score change. Compare view: two maps side by side on desktop (stacked on phone), synced, each playing its run, with the metric changes (for example "peak 6.1 to 2.8 people/m²").

## Done when

- [x] Fix it on the example shows at least one better layout
- [x] `npm run check` passes

## Handoff

Done (Fri 11 Dec 22:40 IST). Files: `src/app/FixPanel.tsx`, `Compare.tsx`, `useFixIt.ts`, `fixSearch.worker.ts`, `fixCompare.ts` (+ test). `PlaybackLayer.tsx` is split into `usePlaybackClock` + `PlaybackCanvas` so two maps share one clock; `EditorLayer.tsx` exports `addLayers`/`LAYOUT_SRC` for the read-only layout in Compare.

- Fix it step needs a fresh run of the current layout (offers "Run simulation" if not). "Find safer layouts" runs lane A's `findBestFixes` in an app worker (`fixSearch.worker.ts`), which also sends the quick-run baseline score so the list says "risk score x% lower" against the same kind of run, and Stop really stops it (`worker.terminate()`).
- "Check and compare" re-runs that fix in full with frames (`runInWorker`, `APP_SIM_OPTIONS`), then the map area shows two maps (stacked under 720 px), cameras synced both ways, one timeline, the fix's target outlined.
- Verdict rule (`SAFER_RULE` in `fixCompare.ts`): "Safer" only if the full run scores lower AND peak crowding or time at crush risk falls >= 10% AND time to clear rises <= 10%. Otherwise "Small gain only" or "Not safer". Peak alone cannot be used: the sim caps density at `MAX_PER_M2 = 8`.
- "Use this layout" replaces the layout, goes to Run and runs it.

Checked in headless Edge on the production build, Pushkar demo, 1280 and 390 px: search 108 s, 3 fixes, full check 12 s, two maps playing, drag syncs, no console errors.

Gotcha: on Pushkar every fix is "Small gain only" (peak stays 8 at the main steps, crush minutes move < 1%). Raised as A13 in board/todo.

## Result

Fix it lists the best 3 changes, checks the chosen one with a full run against a 10% rule, and plays it next to the original on two synced maps.
