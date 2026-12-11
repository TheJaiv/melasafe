# A07 Traffic on the roads

- Lane: A (simulation)
- Depends on: A06
- Files: src/sim/traffic.ts, src/sim/traffic.test.ts
- Owner: Aditya (lane A agent, MacBook). Coded from about 20:10, claimed here once it was ready to land
- Started: Fri 11 Dec 21:32 IST

## Goal

Cars and two-wheelers drive in from the edge of the map to a drop-off or a parking lot, and queues spill back when roads fill.

## Interfaces

- Consumes: `RoadNetwork` (A06), `rng` (A03)
- Produces: `createTraffic(roads, layout, scenario, rng): Traffic` and `stepTraffic(traffic, dtSec, blockedSegments: Set<string>): { unloads: { at: Vec2; people: number }[] }`. Each segment holds `length / 7 m x lanes` cars (a two-wheeler counts 0.3). Free speed 25 km/h, 5 km/h when a segment is over 80% full, 0 when full. Routes are shortest by length. 60% of cars go to drop-off points (30 s stop that blocks one lane), the rest to parking with space left; a full lot sends cars to the next lot. `roadLoad` per segment = cars / capacity. `maxJamLengthM` = longest chain of full segments.

## Done when

- [ ] test: 50 cars on a 100 m single-lane road with a blocked end make the queue spill into the previous segment
- [ ] test: a full parking lot redirects cars to the next one
- [ ] test: zero cars runs without error
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
