# A08 People and cars together

- Lane: A (simulation)
- Depends on: A05, A07
- Files: src/sim/engine.ts, src/sim/engine.test.ts
- Owner: Aditya (lane A agent, MacBook)
- Started: Fri 11 Dec 21:33 IST

## Goal

Join the two simulations: cars unload people at drop-offs and parking, and people standing on a road slow the cars.

## Interfaces

- Consumes: A05, A07
- Produces: `simulate()` now runs traffic too. Drop-off and parking unloads become walkers at that point. Road segments inside the walk area with more than 0.5 people/m² on them count as blocked for that step. Fill `Frame.cars` and `Frame.roadLoad`.

## Done when

- [x] test: with walkers = 0 and cars = 100, people still appear (from car unloads) and reach the target
- [x] test: a crowd on the road in front of the gate raises car delay versus an empty road
- [x] the example rush shows a jam on Temple Road
- [x] `npm run check` passes

## Handoff

Done. `simulate()` now runs traffic and people together (src/sim/engine.ts, `unloadPeople` in src/sim/crowd.ts).

- People from cars are counted in `crowd.waiting` from the start (`traffic.peopleIn`), so time to clear waits for cars still on the way, and a fast run only stops early when nobody is left or waiting **and** `trafficIdle()` (no car on or off the road). Cars that find no road to a stop give their people back (`strandedPeople`) and add the warning "N cars had no road".
- An unload's point is snapped to the nearest open cell that leads to the target, as spawns are (a parking lot outside the walk area comes in at the edge). Anyone with no room waits at the kerb (`crowd.kerb`) until there is.
- Blocked roads: every road piece inside the walk area is cut into stretches of about 20 m. The road is blocked for a step when any stretch has more than 0.5 people/m² on its walkable cells (half-width max(2, 1.75 x lanes) m).
- Traffic has its own random numbers (`seed ^ 0x9e3779b9`), so cars do not change who walks where.
- In the example rush the single drop-off is the bottleneck: 180 cars x 30 s is 90 minutes, so the jam is about 1 km long and time to clear is the full 90 minutes. That is the demo problem Fix it (A09) should solve, for example with more drop-offs or moving the drop-off.
- In the example the gate queue stays north of Temple Road, so people rarely block the road there. The engine test moves the gate onto the road to check the effect.
- Walker numbers in `exampleTemple` runs stay the same, but the time to clear and the warnings count now include the people in cars.

## Result

People and cars run together: cars unload walkers at drop-offs and parking, crowds on a road stop cars, and the example rush now shows a 1 km jam on Temple Road.
