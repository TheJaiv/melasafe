# A28 The plan honest and to scale

- Lane: A (simulation)
- Depends on: A14, A16, A17, A18, A22 (all done)
- Files: src/sim/safeLimit.ts, src/sim/eventPlan.ts, src/sim/signs.ts, src/sim/barricades.ts, tests. The two new `EventPlan` fields are already in src/shared/types.ts.
- Owner: Aditya (lane A agent, MacBook, worktree melasafe-a2)
- Started: Sat 09:45 IST

## Goal

The second review's first 60 seconds: "Holds about 1,733", to the person, from one run; 7 volunteers for 6,700 people; 14 banners and 8 crossing barricades for a 400-guest party. Make the plan's numbers honest and its items sized to the event.

## Interfaces

- `EventPlan.safeLimitRange: { low, high }`: from the seeds A22 uses, or from the limit at the crowd +-20% if that is cheaper. Round to the nearest 100 (nearest 10 under 1,000). Keep `safeLimit` for code; screens show the range.
- `EventPlan.limitBecause`: one plain line naming what sets the limit, with its two numbers. Examples: "At the peak 43 people a minute reach the sanctum, which lets in 40 a minute (our assumption)"; "Gate 2 is 3 m wide: about 250 people a minute, against 310 arriving at the peak". Mark each rate that is an assumption.
- Posts: size volunteers by the peak flow through each gate, crossing and lot instead of fixed counts. Pick a ratio and label it an assumption in the post's reason. Shanti Vihar stays small; Pushkar grows in proportion.
- Banners: only where a route splits or turns, and at each gate and lot. Drop the rest.
- Barricades: run once more with the barricades as walls. Drop any whose run is worse than without it, and say why in its reason.

## Done when

- [ ] Pushkar and Shanti Vihar plans have `safeLimitRange` and `limitBecause`
- [ ] Shanti Vihar has fewer banners than now; Pushkar's posts scale with its flow
- [ ] tests for each change; `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
