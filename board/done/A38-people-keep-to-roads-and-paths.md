# A38 People keep to the roads and paths; open ground is where they wait

- Lane: C (running lane A tonight), after B37, before A35. An exception to the freeze (DECISIONS 22:00).
- Depends on: A36 (routes with a crowding cost), B30 (tiles), B37
- Files: src/app/tileRoads.ts or tileBuildings.ts (also keep footpaths), src/shared/types.ts (one optional Layout field), src/sim/field.ts, src/sim/crowd.ts, src/sim/engine.ts, src/sim/fixit.ts (holding area on open ground), src/App.tsx and src/app/Answer.tsx (pass the paths in), tests
- Owner: Jaiv (lane C agent)
- Started: Sat 22:04

## Goal

Jaiv, on their own place, with the real route drawn in black round the lawn: "but they cant walk thorugh the building like that na / like the black path i marked is the real path", and "u can cosider the ground as waiting area too". Today every open cell costs the same, so people cut straight across lawns and courtyards. The map tiles have the footpaths round that lawn, but the app drops them: tileRoads.ts keeps only roads for cars.

## Interfaces

- **Read the paths too:** keep the tiles' `path`, `pedestrian`, `steps`, `track` and `service` lines (walking only, never for car traffic), with the roads.
- `Layout.walkways?: { points: Vec2[]; width: number }[]`: roads by class (half the carriageway is fine) and paths at about 3 m. Absent: everything as today, so the demos and back-tests do not change.
- **Cost of walking:** 1 per metre on a walkway, about 2.5 on other open ground (an assumption; pick it so people cut a corner only when it saves real distance, and say the number in "How we got this"). Use it in the first route and in A36's crowding recompute.
- **Open ground as waiting space:** because crowding raises the cost of a full path, people spill onto the open ground beside it and wait there. Do not block lawns, parks or pitches.
- **Make it safer:** the holding-area fix may pick open ground near the entrance (a park, pitch or grass shape from the tiles, if present), and says so: "Hold people on the open ground east of the gate (about 1,900 m²), let 40 a minute in".
- **A switch** on Your place: "People keep to roads and paths", on by default, for places the map has few paths for.

## Done when

- [x] a test: with a lawn between an arrival point and the gate, and a path round it, people take the path; with a crowd, some wait on the lawn
- [x] a test: without `walkways`, the result is exactly as before
- [x] on live, Satish Dhawan hostel with its entrance (B37): the main stream follows the roads and paths round the lawn (Jaiv's black line), nobody crosses the canteen building, and the queue forms at the gate (Sun 00:45, on live: people come round both sides of the lawn on its paths)
- [x] the demos' numbers are unchanged (11 demos hashed frame by frame: identical)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

On a place of the user's own, people keep to the roads and paths on the map. A metre across other open ground counts as 2.5 (`OPEN_GROUND_COST`): going round two sides of a lawn is at most 1.4 times the way across, so people go round, and they cut across only when the way round is over 2.5 times as long. When a path fills up they spill onto the ground beside it and wait there.

- At Satish Dhawan hostel, 2,000 people now walk up the road and round the lawn on its path to the entrance, as Jaiv drew it. Before, they cut across the lawn.
- Paths are read from the same tiles as the roads (they were dropped before), with walking widths by road class: 3 m for a path, 4 to 6 m for roads. Those widths are assumptions. Roads the user draws count too.
- The holding fix names a lawn, park or pitch from the map when one near the entrance is big enough ("Hold people on the open ground west of Entrance 1 (about 2,100 m²), and let in ..."); otherwise it says "a pen", as before. It is still only the wording: the pen itself is not simulated (A23).
- Switch on Your place: "People keep to roads and paths", on by default. /check always uses them.
- `Layout.walkways` and `Layout.openGround` are set at run time only (`runLayout` in src/app/entrances.ts), so drawings, plan links and demos do not carry them.
