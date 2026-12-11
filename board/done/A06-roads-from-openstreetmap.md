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

- [x] test: `parseOverpass` on the small fixture gives the expected segment and node counts
- [x] test: a one-way tag gives `oneway: true`
- [ ] moved to A06a: a cached file `public/venues/example.roads.json` (needs the real demo venue, H03)
- [x] `npm run check` passes

## Handoff

Done, except the cached roads file, which is now A06a.

- `fetchRoads(center, radiusM)` posts to `https://overpass.private.coffee/api/interpreter`, **not** overpass-api.de (see DECISIONS.md: it banned our queries). It retries busy replies (429 and 5xx) up to 3 times and throws a clear error otherwise. Callers must fall back to a cached network.
- `parseOverpass(json, origin, radiusM?)` takes a radius. Roads are cut where they cross it, and the cut ends and any node within 30 m of it get `edge: true`.
- `node scripts/cache-roads.ts <lat> <lng> [radiusM] [outFile]` saves a roads file. Not run yet.
- Browser (CORS) access to overpass.private.coffee is unconfirmed. It rate-limited this Mac. Do not call Overpass live from the app until that is checked.
- Do not cache roads for the placeholder temple: its drop-off and the "jam on Temple Road" check need its hand-drawn roads.

## Result

parseOverpass turns an Overpass reply into road segments, nodes and edge nodes, and fetchRoads loads it from overpass.private.coffee with retries. The cached demo roads moved to A06a.
