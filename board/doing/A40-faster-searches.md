# A40 Faster safe number and Make it safer, same answers

- Lane: A
- Depends on: nothing
- Files: src/sim/safeLimit.ts, src/sim/fixit.ts, src/sim/fixJobs.ts, src/sim/pool.ts, src/sim/*InWorker.ts, src/app/useEventPlan.ts, src/app/useSimulation.ts
- Wanted on live by: Thu 17 Dec, 2 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner: Aditya (lane B agent, taking a lane A task)
- Started: Wed 16 Dec 18:27

## Why

On stage every second of "Working..." hurts. Measured on 16 Dec (Pushkar demo): the safe number takes 32 s from the click in the browser (17 runs in a row, one worker); Make it safer's "events" job takes about 72 s because it **re-runs the same 17-run safe-limit search** the plan already did (fixJobs.ts:22-24 calls fixit.ts:532); "If more come" is 16 runs of 12 to 28 s.

## The changes, in this order

1. **Reuse the plan's safe limit** in Make it safer: pass it in instead of searching again, and run stagger, holding and meter as separate jobs on the pool.
2. **Run the safe-limit search in parallel** on the existing pool (pool.ts): evaluate the next two possible midpoints alongside the current one, and run the extra seeds (2 and 3) at the same time. **The answer must be exactly the same as today's** for the same inputs, so the README, deck and video numbers still hold.
3. **Stop at the first danger minute:** an option in engine.ts that ends a fast run as soon as a minute is at or above the danger density (unsafe runs reach it at about minute 54 to 66 of 128). Only for the yes/no checks of the searches.
4. **Cancel for real:** useEventPlan.ts:49-52 and useSimulation.ts:63-66 only set flags, so switching demos stacks up searches. Terminate the old workers.

While there (found by the review, one line each in the handoff if left): safeLimit.ts:71, if an extra seed is already unsafe at lo/1.5, that unsafe crowd becomes the low end of the range; the safe limit allows 0 minutes at danger while the verdict and ladder allow up to 1 (eventPlan.ts:31, ladder.ts:45, range.ts:38). Say which rule wins in DECISIONS before changing either.

## Done when

- [ ] a test: the parallel safe limit equals the serial one, number for number, on the demos
- [ ] the safe number on Pushkar (demo, laptop, Chrome) takes 15 s or less, and the handoff gives before/after times
- [ ] switching between three demos quickly leaves no old worker running (checked in the browser's task manager or a test)
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors
