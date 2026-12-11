# C13 Society demo venue

- Lane: C (cross-lane: also adds src/shared/society.ts and edits src/demos/; say so in the handoff)
- Depends on: none
- Files: src/shared/society.ts (new), src/shared/society.test.ts (new), src/demos/demos.ts, public/demos/society-plan.png (new)
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 22:40 IST

## Goal

A made-up housing society that is the first demo and the test venue for the event plan. It is not a real place. No teammate's real society goes in git: the repo is public, and a society plan shows where people live.

## Interfaces

- Produces: `shantiVihar: Layout` and `newYearEvening: Scenario` in src/shared/society.ts.
- Layout, about 220 by 180 m:
  - origin: an ordinary spot in any Indian city (the plan view hides the map anyway);
  - 4 towers (`stall`, labels "Tower A" to "Tower D") and a clubhouse (`stall`);
  - "Event lawn" (`target`, about 40 by 30 m), with a stage (`stall`) on one side;
  - a boundary wall with a main gate (6 m, `both`) on the public road and a side gate for people on foot (3 m, `both`);
  - "Parking A" (30 cars) near the main gate and "Parking B" (40 cars) behind Tower C, both reached by internal `service` roads;
  - a public road along one side (`secondary`, 2 lanes, edge nodes at both ends), joined to the internal loop through the main gate;
  - a drop-off just inside the main gate;
  - spawns at each tower door (residents) and at the side gate (guests from the bus stop).
- Scenario:
  - `startClock` "19:00";
  - walkers 400;
  - cars 120 (more than the 70 spaces, so overflow shows);
  - twoWheelers 80;
  - peoplePerCar 3;
  - arrivals from 0 to 60 min;
  - duration 150 min;
  - seed 7.
- Demos page: first card "Shanti Vihar society, New Year evening (made-up)", in plan view.
- Sample plan image: a clean drawn plan of the same layout in public/demos/ (labels, no map), for B14, C12 and the video. If drawing a PNG is hard, ship an SVG and let the app turn it into a PNG in the browser before upload.

## Done when

- [ ] test: a fast run has no warnings (every spawn reaches the lawn, every car reaches a stop) and at least one lot fills
- [ ] the demo card opens and runs on the live site
- [ ] the sample image is in public/demos/
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
