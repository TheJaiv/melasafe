# B30 Buildings from the map block walking

- Lane: B (app), **top priority before the Sat 18:00 freeze**, above B28
- Depends on: B20 (roads from the map tiles)
- Files: src/app/tileRoads.ts (decode the `building` layer from the same z14 tiles), src/app/tileBuildings.ts (new, if cleaner), src/app/useTileRoads.ts, src/App.tsx (one simulation layout for every run), src/app/editor/EditorPanel.tsx or the place step (the switch), tests
- Owner:
- Started:

## Goal

Jaiv tried their own place (Satish Dhawan hostel, IIT BHU): "i kept a entry point and a place where they go / but instead of going through road they are flyinf and going over building". The crowd only treats walls and stalls the user drew as obstacles. For a place picked on the map, the app reads the roads from the tiles but not the buildings, so people walk straight through canteens and hostels. Any judge who tries their own place will see this.

## Interfaces

- **Read the buildings:** decode the `building` polygons from the same OpenFreeMap z14 tiles `fetchTileRoads` already loads (outer rings, in local metres, clipped to the walk area, skipping anything under about 4 m²).
- **One simulation layout:** `withBuildings(layout, buildings): Layout` adds them as stalls with ids `mask-building-N` and the label "Building (from the map)". The map already draws buildings, and `mask-` elements are not drawn or picked (editorModel.ts). Merge them at run time in one place (for example `simLayout` in App.tsx), and pass that layout to every simulation: the run, Make it safer, the safe limit, If more come, the barricade check and the range. The editor keeps showing the user's own layout.
- **Never block what the user marked:** skip a building that overlaps a target polygon, or has a gate or arrival point within 2 m. A target drawn on a building (the hostel here) must stay reachable, with people walking up to its edge.
- **A switch on Your place:** "Buildings on the map block walking", on by default, with the count ("212 buildings"). Off is for open ground floors or passages the map does not know.
- **Scope:**
  - Only places picked or searched on the map, and plan links of those places (re-read from the tiles on open, like the roads).
  - The demos keep their own drawn layouts: Pushkar, Kashi, the back-tests and Shanti Vihar are unchanged, so their numbers and /validation stay as they are.
- **How we got this:** one line: "Buildings from OpenStreetMap block walking; courtyards and ground-floor passages the map does not know are treated as solid."

## Done when

- [ ] a test: a building between an arrival point and a target makes the walk go round it (the path is longer than a straight line)
- [ ] a test: a target drawn on a building is still reached
- [ ] on a real place (Satish Dhawan hostel, IIT BHU) people walk along the roads and paths, not through buildings
- [ ] the demos' numbers are unchanged (scripts/demo-numbers.ts)
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
