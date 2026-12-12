# A16 Banner spots

- Lane: A (simulation)
- Depends on: none
- Files: src/sim/signs.ts (new), src/sim/signs.test.ts (new), src/sim/index.ts
- Owner: Aditya (lane A agent, MacBook)
- Started: Fri 23:10 IST

## Goal

Tell the organiser where to put banners and which way each arrow points: one for drivers at every junction on the way to parking, and one for people on foot wherever their way turns.

## Interfaces

- Produces: `planSigns(layout: Layout, result: SimResult): PlanSign[]` and `walkRoute(layout: Layout, from: Vec2): Vec2[]` (A17 uses it).
- **Drive banners:** shortest road path by length, respecting `oneway`, from each edge node to each parking lot and drop-off that got vehicles (`result.lots`, when present). At each node on the path with 3 or more segments, add a banner: kind `parking` or `drop-off`, label from the element label ("Parking A" if none).
- **Walk banners:** `walkRoute` steps down the target distance field (8 neighbours, 1 m) from each parking lot centroid, drop-off and spawn. Add a banner where the heading changes by more than 35 degrees within 10 m, and at each gate the route passes (kind `event`, label from the target label, or "Event"). If the layout has a gate with role `exit`, add `exit` banners the same way from the target to it.
- **Arrow:** turn angle between the direction coming in and the direction going on (each over about 10 m): under 30 degrees is `straight`, otherwise `left` or `right` (y grows north). `headingDeg` is the outgoing direction.
- Merge banners of the same audience and kind within 15 m. Keep at most 6 drive and 8 walk banners, busiest routes first. Ids S1, S2, ... with drive banners first, each in route order.

## Done when

- [x] test: a corridor going north 40 m then west 40 m to the target gives one walk banner at the corner with arrow `left`
- [x] test: a T junction where the lot is to the east of a road coming from the south gives a drive banner with arrow `right`
- [x] test: `exampleTemple` gives at most 14 banners, every walk banner inside `walkArea`
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

Paused by Aditya at 23:12 IST Fri; resumes about 00:50 Sat.

- Done (uncommitted in the working tree of Aditya's MacBook, not pushed): `src/sim/signs.ts` (`planSigns`, `walkRoute`), `src/sim/signs.test.ts` (6 tests, all pass), exports added in `src/sim/index.ts`.
- Next: run `npm run check` and `npm run lint`, look at the example temple's banners once for sense, tick the Done-when boxes, write Result, move to `board/done/`, commit `[A] done A16`, push.
- Gotchas: weights are a guess (a spawn counts as busy as all lots together, since no scenario is passed in); merge also requires the same label and arrow; `walkRoute` caches the grid per layout object, so never mutate a layout between calls. A stray `src/sim/zz.test.ts` may exist from a debug print: delete it.

## Result
planSigns and walkRoute in src/sim/signs.ts, 6 tests; npm run check passes (243 tests).
