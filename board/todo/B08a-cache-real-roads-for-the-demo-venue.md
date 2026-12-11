# B08a Cache real roads for the demo venue

- Lane: B (app)
- Depends on: A06, B08
- Files: public/venues/example.roads.json
- Owner:
- Started:

## Goal

Split from B08: replace the hand-drawn roads of the Pushkar demo venue with real OpenStreetMap roads, cached so the demo works offline.

## Interfaces

- Consumes: `fetchRoads` (A06), `pushkarTemple` in `src/shared/examples.ts`
- Produces: `public/venues/example.roads.json` for the Pushkar origin; the demo button already loads it when it parses (B07).

## Done when

- [ ] the demo shows real roads around the Brahma Temple and cars run on them
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
