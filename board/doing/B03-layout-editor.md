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

- [ ] drawing a wall, a gate and a parking lot and reloading the page keeps them
- [ ] exported JSON loads back unchanged
- [ ] works with touch on a phone
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
