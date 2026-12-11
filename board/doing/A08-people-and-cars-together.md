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

- [ ] test: with walkers = 0 and cars = 100, people still appear (from car unloads) and reach the target
- [ ] test: a crowd on the road in front of the gate raises car delay versus an empty road
- [ ] the example rush shows a jam on Temple Road
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
