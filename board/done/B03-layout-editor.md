# B03 Layout editor

- Lane: B (app)
- Depends on: B02
- Files: src/app/editor/*
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 20:53 IST

## Goal

Draw the event plan on the map with a mouse or a finger.

## Interfaces

- Consumes: `Layout`, `LayoutElement`, `ElementKind`
- Produces: Tools for each `ElementKind`: click to add points, double-click or tap Done to finish; select, move and delete; gate role toggle (entry, exit, both); parking capacity input; a drop-off snaps to the nearest road segment and stores its `roadId`. The layout state is one `Layout` object, saved to localStorage, with export and import as JSON.

## Done when

- [x] drawing a wall, a gate and a parking lot and reloading the page keeps them
- [x] exported JSON loads back unchanged
- [x] works with touch on a phone
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 21:25 (Shrey): done. `src/app/editor/`: `editorModel.ts` (pure: finishShape, hitTest, nearestRoadPoint, move, save/load/parse, GeoJSON; tested), `useEditor.ts` (the one Layout + tool/draft/selection, saved to localStorage key `melasafe.layout.v1`), `EditorLayer.tsx` (map layers + taps/drags, only active in the Draw step), `EditorPanel.tsx` (tools, gate role and width, parking capacity, label, delete, export/import JSON, start from example).
- App now gets the layout from `useEditor()` (falls back to `exampleTemple`). B04 and later: read `editor.layout` in `App.tsx` and pass it to the sim, not `exampleTemple`.
- `Shell`'s `map` prop is now a function of the step, so map layers can know which step is open.
- Drawing: tap to add points, double-click / Enter / Done to finish, Escape cancels. Gates finish after 2 taps, single points after 1. Select / move: tap a shape, drag it (drag pans the map otherwise). Delete key or button removes it.
- Drop-off snaps to the nearest segment in `layout.roads` and stores `roadId`. Until A06 loads real roads it snaps to the example roads.
- Gotcha for B11: on phones the tools are below the map, so people scroll between the map and the tools. A floating Done/Cancel bar over the map would help.
- Fri 21:40: double-tap zoom is off while a draw tool is active (a double tap finishes the shape instead); draft points read from a ref so fast taps are not lost. Headless Edge touch checks: fast double tap does not zoom; finger drag moves a selected wall and the map stays still. In dev, `window.__map` exposes the map for such checks.
- Checked: Chrome (draw wall, gate and parking, reload keeps them, select and drag parking, no console errors); headless Edge with touch at 390 px (3 taps + Done adds a wall); unit test for export -> import unchanged.

## Result

Map editor for every element kind with select, move, delete, gate role, parking capacity, road-snapped drop-off, localStorage and JSON export/import.
