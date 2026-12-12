# A18 Build the event plan

- Lane: A (simulation)
- Depends on: A14, A15, A16, A17
- Files: src/sim/eventPlan.ts (new), src/sim/eventPlan.test.ts (new), src/sim/index.ts
- Owner:
- Started:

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

- [ ] test on `exampleTemple`: at least one banner, a post at the main gate, the verdict follows the rule above, and `JSON.parse(JSON.stringify(plan))` deep-equals the plan
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
