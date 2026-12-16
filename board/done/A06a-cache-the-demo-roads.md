# A06a Cache the demo roads

- Lane: A (simulation)
- Depends on: B08 (the Pushkar venue, H03 is decided), A06
- Files: public/venues/ (shared with lane B), scripts/cache-roads.ts
- Owner: Shrey (lane B agent), closing it as done in B08a
- Started: Sat 12 Dec 10:20 IST

## Goal

Save the real roads around the demo venue, so the demo never waits on Overpass.

## Interfaces

- Consumes: `fetchRoads` (A06)
- Produces: `public/venues/example.roads.json`, made with `node scripts/cache-roads.ts <lat> <lng> [radiusM]`.

## Done when

- [x] `public/venues/pushkar.roads.json` (named for the venue, not example) exists and loads as a `RoadNetwork` with at least one edge node
- [x] the real venue's drop-off and parking lie within about 30 m of a road in it
- [x] `npm run check` passes

## Handoff

- Never query overpass-api.de (see DECISIONS.md). The script uses overpass.private.coffee, which rate-limited this Mac. If it still refuses, try later or from another laptop. Do not work around a ban.
- Do not cache roads for the placeholder `exampleTemple`: its drop-off and the "jam on Temple Road" check need its hand-drawn roads. Wait for H03.

- Same job as lane B's B08a (cache the Pushkar roads into `public/venues/example.roads.json`). Whoever gets there first claims one and moves the other to done with "done in <task>", so the file is made once. Lane A owns `scripts/cache-roads.ts`; lane B owns `pushkarTemple` and the demo button that loads the file.
- Use the Pushkar origin (26.4874, 74.5488) with `node scripts/cache-roads.ts 26.4874 74.5488`. Check that the script runs under plain `node` (its imports use `.ts`); `npx tsx scripts/cache-roads.ts ...` also works now that tsx is a devDependency.

## Result

Done in B08a (commit 4706e41): `public/venues/pushkar.roads.json`, 878 segments and 80 edge nodes within 1.5 km of the temple, built from the map's vector tiles (B20) because Overpass refused. `exampleVenue.test.ts` checks it loads, has edge nodes, and carries the drop-off onto a road within 5 m; the parking ground corner nearest a road is 6.4 m from it (measured Sat 10:25). scripts/cache-roads.ts was not needed.
