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

- [x] test: a fast run has no warnings (every spawn reaches the lawn, every car reaches a stop) and at least one lot fills (`src/shared/society.test.ts`; Parking A fills, "full" = no room for one more car)
- [x] the demo card opens and runs on the live site (first card on /demos; peak 0.7/m², comfortable; plan view)
- [x] the sample image is in public/demos/ (`society-plan.png`, 1,700 x 1,520 px, 6 px per metre, drawn from the layout by `ai/draw_society_plan.py`)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 22:46: done. Cross-lane, as the task says: new `src/shared/society.ts` and its test (shared folder), and `src/demos/demos.ts` (society is the first card, kind `example`, so it opens in plan view).
- Layout: wall 220 x 180 m (x -110..110, y -90..90), walk area 260 x 220 m. Main gate (6 m) at x 40 and side gate (3 m) at x -80, both on the south wall facing Link Road (y -100, edge nodes at x ±1,200). Cars come in by the main gate drive onto a one-lane service loop. Parking A (30) just inside the main gate, Parking B (40) along the east wall behind Tower C. Drop-off on the main gate drive. Spawns at the four tower doors and at the bus stop outside the side gate.
- For lane A (A15): in the traffic model 60 % of cars drop their people off and leave (`DROPOFF_SHARE`), so the 120 cars plus 80 two-wheelers need only about 72 spaces: Parking A fills, Parking B ends with about 5 free, and nothing overflows. If cars that drop people off should also park (likely at a society event), the 50-car overflow the task meant will show.
- The sample plan's scale is 6 px per metre and north is up, which B14 and C12 can use to check their alignment.

## Result

Made-up Shanti Vihar society with a New Year evening scenario: first demo card (live), a passing test, and a printed-style site plan in `public/demos/society-plan.png`.
