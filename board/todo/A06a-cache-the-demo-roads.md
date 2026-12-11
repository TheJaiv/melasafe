# A06a Cache the demo roads

- Lane: A (simulation)
- Depends on: B08 (the Pushkar venue, H03 is decided), A06
- Files: public/venues/ (shared with lane B), scripts/cache-roads.ts
- Owner:
- Started:

## Goal

Save the real roads around the demo venue, so the demo never waits on Overpass.

## Interfaces

- Consumes: `fetchRoads` (A06)
- Produces: `public/venues/example.roads.json`, made with `node scripts/cache-roads.ts <lat> <lng> [radiusM]`.

## Done when

- [ ] `public/venues/example.roads.json` exists and loads as a `RoadNetwork` with at least one edge node
- [ ] the real venue's drop-off and parking lie within about 30 m of a road in it
- [ ] `npm run check` passes

## Handoff

- Never query overpass-api.de (see DECISIONS.md). The script uses overpass.private.coffee, which rate-limited this Mac. If it still refuses, try later or from another laptop. Do not work around a ban.
- Do not cache roads for the placeholder `exampleTemple`: its drop-off and the "jam on Temple Road" check need its hand-drawn roads. Wait for H03.

- Same job as lane B's B08a (cache the Pushkar roads into `public/venues/example.roads.json`). Whoever gets there first claims one and moves the other to done with "done in <task>", so the file is made once. Lane A owns `scripts/cache-roads.ts`; lane B owns `pushkarTemple` and the demo button that loads the file.
- Use the Pushkar origin (26.4874, 74.5488) with `node scripts/cache-roads.ts 26.4874 74.5488`. Check that the script runs under plain `node` (its imports use `.ts`); `npx tsx scripts/cache-roads.ts ...` also works now that tsx is a devDependency.

## Result
