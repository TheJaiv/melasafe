# A11 Random venue generator

- Lane: A (simulation)
- Depends on: A02
- Files: src/sim/generate.ts, src/sim/generate.test.ts
- Owner: Jaiv (lane C agent, MacBook), taken from lane A to unblock C05. Finished by Aditya's second lane A session, which had already built it (from 20:19) when this was claimed
- Started: Fri 11 Dec 21:14 IST

## Goal

Make thousands of believable fake venues for training data.

## Interfaces

- Consumes: `Layout`, `buildGrid` (A01), `distanceField` and `unreachable` (A02)
- Produces: `generateVenue(params: VenueParams, seed: number): Layout` with `VenueParams = { template: 'temple-compound' | 'mela-ground' | 'lane-pandal' | 'ghat'; gates: number; gateWidthM: number; stalls: number; roadPattern: 'single-road' | 'crossroads' | 'grid'; parkingLots: number }`. Export `VenueParams`. Every generated layout must have all targets reachable from the spawns (check with `unreachable`), otherwise re-draw with the next seed.

## Done when

- [x] test: 200 random seeds all give reachable layouts
- [x] test: same params and seed give the same layout
- [x] `npm run check` passes

## Handoff

Done. Call `generateVenue(params, seed)` from src/sim/generate.ts. Gotchas for C05:

- A seed that gives an unusable venue is re-drawn with seed + 1, so two neighbouring seeds can give the same venue. Space seeds out or drop duplicates.
- `stalls` is a maximum: a small venue places as many as fit.
- Parking lots sit outside the 300 x 300 m walk area, so A08 must move the people getting out there to its edge.

## Result

generateVenue makes temple compounds, mela grounds, lane pandals and ghats, and everyone can get in and out of all 200 test venues.
