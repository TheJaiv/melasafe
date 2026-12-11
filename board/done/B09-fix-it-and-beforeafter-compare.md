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

- [ ] Fix it on the example shows at least one better layout
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
