# A06 Roads from OpenStreetMap

- Lane: A (simulation)
- Depends on: none
- Files: src/sim/osm.ts, src/sim/osm.test.ts, src/sim/fixtures/overpass-small.json
- Owner: Aditya (lane A agent, MacBook). Coded from about 20:10, claimed here once it was ready to land
- Started: Fri 11 Dec 21:32 IST

## Goal

Load the real road network around the venue.

## Interfaces

- Consumes: `RoadNetwork`, `LatLng`, `toLocal`
- Produces: `fetchRoads(center: LatLng, radiusM: number): Promise<RoadNetwork>` (Overpass API `https://overpass-api.de/api/interpreter`, ways with a `highway` tag except footway, path and steps) and `parseOverpass(json: unknown, origin: LatLng): RoadNetwork` (split ways at shared nodes into `RoadSegment`s, `lanes` from the tag or 2 for primary/secondary and 1 otherwise, `oneway` from the tag, nodes within 30 m of the radius edge get `edge: true`). Use `toLocal` from `src/shared/geo.ts`.

## Done when

- [ ] test: `parseOverpass` on the small fixture gives the expected segment and node counts
- [ ] test: a one-way tag gives `oneway: true`
- [ ] a cached file `public/venues/example.roads.json` exists for the demo so the demo never needs Overpass live
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
