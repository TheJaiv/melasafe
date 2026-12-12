# B20 Roads for any place, from the map's own tiles

- Lane: B (app)
- Depends on: none
- Files: src/app/tileRoads.ts (new), src/app/tileRoads.test.ts (new), src/app/MapView.tsx, src/app/PlaceSearch.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Sat 12 Dec 08:10 IST

## Goal

Real roads only load for venues we cached, because Overpass banned or rate-limited us. The map already downloads every road as vector tiles. Build the road network from them, so any searched place works.

## Interfaces

- `roadsFromTiles(map: maplibregl.Map, box: Box, origin: LatLng): RoadNetwork`: read the OpenFreeMap `transportation` layer with `querySourceFeatures`, clip to about 1.2 km around the venue, convert to local metres, stitch pieces cut at tile edges by snapping end points within 2 m, split at shared points into nodes and segments, map the road class to `RoadKind`, carry `oneway` and names where present, and mark nodes on the clip edge as `edge`.
- Use it when a venue has no cached roads, before trying Overpass.

## Done when

- [x] test with a saved tile-feature fixture: pieces cut at a tile edge come back as one segment
- [x] searching three Indian venues not in our cache gives roads, and a run has no "stranded cars" warning
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 12 Dec 09:00 IST: done.
- **Changed from the interface above:** not `querySourceFeatures` on the live map. That only returns tiles loaded for the screen (about 300 m at the venue zoom), not 1.2 km. Instead `fetchTileRoads(origin, radiusM)` reads the TileJSON at `https://tiles.openfreemap.org/planet`, fetches the z14 tiles around the place (the tiles' most detailed level, 4 to 9 tiles, mostly already in the browser cache) and decodes them with `@mapbox/vector-tile` and `pbf`. Both were already installed as maplibre-gl's own dependencies and are now listed in package.json (commit 4e01970; the lockfile root was edited by hand, `npm ci --dry-run` is happy). `MapView.tsx` and `PlaceSearch.tsx` were not touched: the hook is `src/app/useTileRoads.ts` and App calls it when a place is picked.
- `src/app/tileRoads.ts`: `tilesAround`, `decodeTile` (transportation lines; names from transportation_name, English first), `roadsFromLines` and `withRoads` (drop-offs snapped onto the new roads). Joining: lines sorted longest first, each sampled every 1 m, and stretches within 1.5 m of a road already kept are dropped (each tile draws roads into its buffer, so without this every road near a tile edge comes twice). Points within 2 m become one node, a piece that stops on the side of another road joins it there, and pieces meeting end to end with the same class and direction are merged. The result goes through lane A's `parseOverpass` (radius cut, `edge` nodes, splits at junctions, kinds, lanes, oneway). Classes kept: motorway, trunk, primary, secondary, tertiary, minor, service, track. Not kept: paths, rail, ferries, `*_construction`.
- Tests (`tileRoads.test.ts`, 9): a fixture of real tile pieces around a tile edge near Brahma Temple (`fixtures/tile-edge-road.json`) comes back as one piece across the edge, with no road drawn twice. With the overlap removal switched off, this test and two others fail. Also: overlap, exact copy, junction split with oneway and kind, paths and rail left out, radius cut with an edge node, names, tile list, drop-off snap.
- Checked with real tiles: Pushkar 54 km of road in 0.7 s. Siddhivinayak (Mumbai), Kalighat (Kolkata) and Ramlila Maidan (Delhi), none cached, give 1,424 to 2,037 segments in 1.3 to 1.8 s. A 60-minute run on each (spawns, a target, a drop-off and a lot by the nearest road) has no warnings at all. In the app (production build, headless Edge): searching "Kalighat Kali Temple" and picking it gives "Roads: 120.1 km within 1.2 km" in about 2 s, with 1,984 segments in the saved layout; no console errors. `npm run check`: 39 files, 338 tests.
- Gotcha: importing `@mapbox/vector-tile` makes TypeScript load the real `geojson` types, so maplibre's `data:` became strict; `EditorLayer.tsx`'s empty collection is now typed `FeatureCollection` instead of `as const`.
- Dead ends: 222 of 654 nodes around Pushkar. Their share near tile edges is the same as anywhere else (3 within 4 m of an edge, all short service lanes), so they are real lanes and driveways, not broken joins.
- Next: B08a can use this to cache Pushkar's roads, with no Overpass needed.

## Result

Any searched place gets its real roads (1.2 km around it) from the map's own vector tiles in 1 to 2 s, joined across tile edges with no road drawn twice; three uncached Indian venues ran with no stranded cars.
