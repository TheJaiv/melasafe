# B08 Real demo venue

- Lane: B (app)
- Depends on: B07
- Files: src/shared/examples.ts (shared), public/venues/*
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 21:35 IST

## Goal

Replace the placeholder temple with the real demo venue from DECISIONS.md (HUMANS.md H03).

## Interfaces

- Consumes: A06, B03
- Produces: Trace the real walls, gate, stalls, drop-off and parking in the editor, export, paste into `exampleTemple`, and cache its roads with `fetchRoads` (A06). Keep the field names.

## Done when

- [x] the example button shows the real place, and the rush run still turns the gate red
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 22:05 (Shrey): done. Venue: Brahma Temple, Pushkar (DECISIONS.md). Added `pushkarTemple` and `kartikPurnimaMorning` to `src/shared/examples.ts` INSTEAD of replacing `exampleTemple`, because six of lane A's test files use `exampleTemple`.
- Traced from OpenStreetMap: the temple compound (way 437313349) is the wall, its north notch (entrance steps) the one 4 m gate, way 437267147 a stall block, way 1167671005 the parking ground (200 cars), drop-off on the temple road, spawns at the ghats end of the car-free Brahma Temple Road, the market and the parking. Origin = the Brahma Temple node.
- Roads: Overpass rate-limited/timed out (429 on overpass.private.coffee, 502 on overpass-api.de) for the 1.5 km query, so `pushkarTemple.roads` holds the real car roads within about 0.6 km (from a small OSM query), split where they meet; car-free lanes left out. Real 1.5 km roads: B08a, which writes `public/venues/pushkar.roads.json` (renamed from example.roads.json so another venue's roads are never laid over Pushkar). `exampleWithRoads` snaps the drop-off onto cached roads.
- The demo button, the editor's default layout and "Start from example" now use Pushkar.
- App runs use `APP_SIM_OPTIONS` (one frame every 10 s, `src/app/useSimulation.ts`): the Pushkar run drops from 55 MB to 11 MB of frames with the same metrics.
- Checked: `src/app/pushkarDemo.test.ts` runs the real sim: peak 8 people/m², crush-risk density within 5 m of the steps (about 5 s here). In Chrome: one click -> real run in the background (no mock label), 8.0 people/m² very dangerous at 53:46, 99 min at crush risk, 1,027 m car queue, roads coloured, red knot at the steps and dark red at the sanctum; no console errors.

## Result

One-click demo is now the Brahma Temple at Pushkar on Kartik Purnima morning; the real run turns the steps red.
