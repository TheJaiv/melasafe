# A18 Build the event plan

- Lane: A (simulation)
- Depends on: A14, A15, A16, A17
- Files: src/sim/eventPlan.ts (new), src/sim/eventPlan.test.ts (new), src/sim/index.ts
- Owner: Aditya (lane A agent, MacBook)
- Started: Sat 01:05 IST

## Goal

One call that turns a full run into the `EventPlan` the app shows and prints.

## Interfaces

- Produces: `buildEventPlan(layout: Layout, scenario: Scenario, result: SimResult, opts?: { safeLimit?: number | null; fix?: Fix }): EventPlan`. It is fast and runs on the main thread. `safeLimit` comes from A14's worker call, which the app makes separately, and is null until that finishes.
- `verdict`: `unsafe` if `minutesAboveDanger` >= 1; `tight` if `peakDensity` >= `DENSITY_AMBER`, `overflowCars` > 0 or `maxJamLengthM` >= 200; otherwise `safe`.
- `parking`: from `result.lots`. `fillOrder` is the order lots started filling (ties go to the one nearer the target). Label from the element label, or "Parking A", "Parking B", ... in fill order.
- `timeline` (sorted by `atMin`):
  - when arrivals peak (the busiest 5 minutes of arrivals);
  - each lot filling up: "Parking A full: send cars to Parking B";
  - the crush-risk window, from the first to the last minute any place is at or above `DENSITY_DANGER`: "Crush risk near <nearest gate or element label>: pause entry and let people in in batches". If there is none, the same for `DENSITY_AMBER` with "Crowded near ...";
  - "Everyone is in" at `timeToClearMin`.
- The result is plain JSON: no typed arrays, no frames. It goes to `/api/advise` as is.

## Done when

- [x] test on `exampleTemple`: at least one banner, a post at the main gate, the verdict follows the rule above, and `JSON.parse(JSON.stringify(plan))` deep-equals the plan
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
buildEventPlan in src/sim/eventPlan.ts (7 tests), exported from src/sim/index.ts. Pushkar demo: unsafe, 14 banners, 7 barricades, 4 posts, 4 timeline items, 3.7 s for the run plus plan. Two choices differ from the task text: (1) lots are named by their order in the layout ("Parking A" is the first parking element), the same name their banners use in signs.ts, not by fill order, so the banner and the plan never disagree; `fillOrder` carries the fill order. (2) With no per-lot start times in LotReport, fill order is: lots that got cars first, then earliest fullAtSec, then more cars, then nearer the target. An exit-all run has no arrivals item and ends with "Everyone is out". npm run check passes.
