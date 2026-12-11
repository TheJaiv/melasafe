# A11 Random venue generator

- Lane: A (simulation)
- Depends on: A02
- Files: src/sim/generate.ts, src/sim/generate.test.ts
- Owner: Jaiv (lane C agent, MacBook), taken from lane A to unblock C05
- Started: Fri 11 Dec 21:14 IST

## Goal

Make thousands of believable fake venues for training data.

## Interfaces

- Consumes: `Layout`, `buildGrid` (A01), `distanceField` and `unreachable` (A02)
- Produces: `generateVenue(params: VenueParams, seed: number): Layout` with `VenueParams = { template: 'temple-compound' | 'mela-ground' | 'lane-pandal' | 'ghat'; gates: number; gateWidthM: number; stalls: number; roadPattern: 'single-road' | 'crossroads' | 'grid'; parkingLots: number }`. Export `VenueParams`. Every generated layout must have all targets reachable from the spawns (check with `unreachable`), otherwise re-draw with the next seed.

## Done when

- [ ] test: 200 random seeds all give reachable layouts
- [ ] test: same params and seed give the same layout
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
