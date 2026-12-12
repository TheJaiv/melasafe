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

- [x] Pushkar and Shanti Vihar plans have `safeLimitRange` and `limitBecause`
- [x] Shanti Vihar has fewer banners than now; Pushkar's posts scale with its flow
- [x] tests for each change; `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

Done, all in `src/sim/` unless noted (415 tests pass):
- `safeLimit` now also searches two more seeds near its first answer (17 runs at most, Pushkar 4.9 s in Node) and returns `range { low, high }`, rounded to the nearest 100 (10 under 1,000) with `roundLimit`. `buildEventPlan` takes `opts.safeLimitRange` and puts it on `EventPlan.safeLimitRange`. Pushkar: limit 1,733, range 1,700 to 1,700 (the sanctum rate fixes it, so the seeds agree: show "about 1,700"); Shanti Vihar: 3,436, range 3,400 to 3,700.
- `EventPlan.limitBecause` from a new `flow.ts`: the busiest 5 minutes against the tightest gate (82 people a minute per metre, the Green Guide rate) or counter (`throughputPerMin`, marked "our assumption"). Pushkar: "At the peak about 168 people a minute reach Sanctum (darshan), which lets in 40 a minute (our assumption)". Shanti Vihar, where nothing is short, says so and names the busiest spot's density.
- Banners: `planSigns(layout, result, { people })` caps them by size (drive 2 to 6, walk 3 to 8, our own rule), and drivers to several lots who turn the same way at one junction get one banner ("Parking A and B", or "Parking" for three or more). Shanti Vihar 14 to 11 banners (5 drive, 6 walk).
- Volunteers: `planPosts(..., scenario)` sizes gates by people a minute at the peak (1 per 30), lots by cars a minute (1 per 8), hotspots by peak (1 per 60); each post's duty says the rule is ours. Shanti Vihar 6 volunteers in 5 posts, Pushkar 12 in 4 (was 7 and about 10 before).
- Barricades: crossings are capped by flow (one per 60 people a minute at the peak, 1 to 4), Shanti Vihar 8 crossing pieces to 4. `verifyBarricades(layout, scenario, barricades)` runs the simulator without them and with each kind as walls, drops a kind that scores worse (over 1%) and says what the run showed in each kept one; `buildEventPlan(..., { verifyBarricades: true })` uses it. It costs 1 plus up to 3 fast runs (Pushkar 13 s), so it must run in a worker: **the app does not turn it on yet** (lane B, or a follow-up). On Pushkar both with and without reach the model's ceiling of 8, so the check keeps every kind and the reason quotes minutes at crush risk.
- Lane B edits (small): `useEventPlan` passes `safeLimitRange`; `verdictLine` and the "How we know" line show the range and `limitBecause`.

