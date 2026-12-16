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

- [x] a test: the parallel safe limit equals the serial one, number for number, on the demos
- [ ] the safe number on Pushkar (demo, laptop, Chrome) takes 15 s or less, and the handoff gives before/after times
- [x] switching between three demos quickly leaves no old worker running (checked in the browser's task manager or a test)
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Result

Done in 146a096. Same answers: the saved results of all eight demos were made again and no byte changed; `scripts/parallel-limits.test.ts` holds the parallel search to the saved number on the seven demos the app checks.

Pushkar, dev site, Aditya's MacBook (M5), before and after:

| | Before | After |
| --- | --- | --- |
| Safe number, the search itself | 22.7 s | 8.7 to 9.7 s |
| Safe number from the click (the run comes first, 7.8 s) | about 31 s (run and search added up) | about 17 s |
| Make it safer, once the safe number is known | 49.7 s | 47.4 s |
| "If more come" | 51.2 s | not changed |

- **The 15 s box:** the search meets it, the time from the click does not. Starting the search together with the run was tried: the number came at 10.3 s but the verdict slipped from 7.8 to 13.1 s, so the verdict stays first.
- **Make it safer hardly gained on this Mac.** It no longer searches the safe limit again, but 16 runs of about 10 s on 4 workers is now the floor. 8 workers gave 41 s. It gains more where the events job was the long tail (the 72 s in this task).
- Workers: the run, the safe limit, Make it safer and its check are all stopped when something else starts (tests; and three quick switches in the planner left only the newest search's four).
- Left as they are, because either would move published numbers: an extra seed already unsafe at lo/1.5 puts that unsafe crowd at the low end of the range (`nearby` in safeLimit.ts); and the safe limit allows no time at crush risk where the verdict and "If more come" allow under a minute.
not on live yet: 146a096
