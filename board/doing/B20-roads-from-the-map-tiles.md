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

- [ ] test with a saved tile-feature fixture: pieces cut at a tile edge come back as one segment
- [ ] searching three Indian venues not in our cache gives roads, and a run has no "stranded cars" warning
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
