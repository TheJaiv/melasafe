# A35 A share of arrivals on each arrival point

- Lane: A (simulation), after A33; the editor field is a small edit in a lane B file (listed)
- Depends on: nothing
- Files: src/shared/types.ts (one optional field), src/sim/grid.ts, src/sim/crowd.ts, tests; src/app/editor/EditorPanel.tsx (the field), src/app/editor/editorModel.ts (label on the map); "How we got this" lists the shares
- Owner: Jaiv (lane C agent, running lane A too)
- Started: Sat 21:27

## Goal

Jaiv: "Can u add weights to different entrances / Like I know more people come from A side so I can add a weight to it". Today every "Where people come from" point gets the same share of the people on foot, so an organiser who knows 70% come from the bus stand cannot say so. (The Chinnaswamy back-test got its 35/30/20/10/5 split by repeating spawn points.)

## Interfaces

- `LayoutElement.share?: number`, for spawn points only: a relative weight, default 1. With 3 at one point and 1 at another, 75% arrive at the first. Weights of 0 mean nobody comes from there.
- Engine: the grid keeps a weight for each spawn cell, in the same order as `spawnCells`. The crowd picks a spawn point by weight among the ones that have a path to the target. **When every share is 1 or unset, use the existing uniform pick unchanged**, so every existing result stays the same: the back-tests, demos, /validation and the tests.
- Editor: selecting a "Where people come from" point shows "Share of people arriving here" as a number field (default 1), with the resulting percentage next to it ("about 70% of people on foot"). The map label shows the percentage when shares differ.
- The plan link and plan file carry it (it is a layout field).
- "How we got this" lists each arrival point's share as an input.
- Do not change the Chinnaswamy layout: its repeated spawn points stay, so its numbers match /validation.

## Done when

- [x] a test: shares 3 and 1 put 70 to 80% of people at the first point; all shares 1 gives exactly the same result as before
- [x] the field works in the editor and the percentage updates
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

Each "Where people come from" point has a share (`LayoutElement.share`, a weight, 1 when unset). The editor shows the percentage beside the field and, when the shares differ, on the map. "How we got this" and the annexure list where people come from with the percentages, points with one name added together.

- Equal or unset shares take the old random pick unchanged: 11 demos are byte-identical to before (Chinnaswamy's was checked after A37, and its points are all unset).
- Banners and the volunteers' stop-entry counts use the shares too.
- Checked in the browser on Shanti Vihar: 8 at the bus stop against 1 at each of four doors shows 67% and 8%.
- Not in the /check flow: it still spreads people evenly.
