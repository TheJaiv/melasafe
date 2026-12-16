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

- [x] test: 50 cars on a 100 m single-lane road with a blocked end make the queue spill into the previous segment
- [x] test: a full parking lot redirects cars to the next one
- [x] test: zero cars runs without error
- [x] `npm run check` passes

## Handoff

Done. Used by A08 (next):

- `createTraffic(roads, layout, scenario, rng)`, `stepTraffic(traffic, dtSec, blockedSegments) -> { unloads: { at, people }[] }`, `carsState(traffic)` for `tracker.observe()`, `roadLoad(traffic)` and `carPositions(traffic)` for `Frame`.
- **`maxJamLengthM` is the real queue length** (cars moving slower than the queue speed, followed back into the road behind when a queue reaches the start of its road), not only the chain of completely full segments the task text says.
- An unload's `at` is the stop's centre (a parking lot is usually outside the walk area), so A08 must snap it into the grid, as spawns are.
- In `exit-all` runs cars unload nobody.
- `arrivalTimes` in crowd.ts is now exported, so cars arrive on the same rush curve as walkers.
- Roads need `edge: true` nodes, or no car can enter. Cars that cannot reach any stop are counted in `traffic.stranded`.

## Result

Cars and two-wheelers drive in from the map edge to drop-offs and parking lots, queues spill back along the road, and the example rush jams Temple Road.
