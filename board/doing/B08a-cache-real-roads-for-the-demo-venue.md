# B08a Cache real roads for the demo venue

- Lane: B (app)
- Depends on: A06, B08
- Files: public/venues/pushkar.roads.json
- Owner: Shrey (lane B agent, Windows laptop, helper agent)
- Started: Sat 12 Dec 01:40 IST

## Goal

Split from B08: replace the hand-drawn roads of the Pushkar demo venue with real OpenStreetMap roads, cached so the demo works offline.

## Interfaces

- Consumes: `fetchRoads` (A06), `pushkarTemple` in `src/shared/examples.ts`
- Produces: `public/venues/pushkar.roads.json` (1.5 km around the Brahma Temple, `node scripts/cache-roads.ts 26.4873527 74.5488305`); the demo button loads it when it parses and snaps the drop-off onto it (B08). Until then the demo uses the roads within about 0.6 km embedded in `pushkarTemple`. Overpass was rate-limiting on 11 Dec evening.

## Done when

- [ ] the demo shows real roads around the Brahma Temple and cars run on them
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
