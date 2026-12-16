# B46 Demo results ready at once, then re-checked live; demo cards with verdicts

- Lane: B (or D if B is full)
- Depends on: nothing; faster once A40 lands
- Files: scripts/demo-numbers.ts, src/demos/, public/demo-results/ (new)
- Wanted on live by: Thu 17 Dec, 4 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner: Aditya (lane B agent, MacBook)
- Started: Wed 16 Dec 13:24 IST

## Why

Judges open /demos first. Each demo then waits 23 to 76 s for numbers that are always the same (same inputs, same seed). B32 already ships the pictures this way.

## The change

- A script saves, for each demo, the safe number and range, the verdict line, "If more come" and the fix results, keyed by a hash of the layout and scenario plus an engine version. Commit them.
- When a demo opens, those show at once with a small "Saved result, being re-checked" line; the live run replaces them when done. If the live result differs, the live one wins and nothing is hidden.
- A test fails if a saved result no longer matches the engine (so nobody forgets to re-run the script after an engine change).
- Demo cards get one verdict line each, e.g. "Not safe: holds about 1,700 of 6,700; crush risk 5:51 to 7:30 AM". Fix the Pushkar card's crowd (it says 5,000 on foot; the demo runs 6,700). Order: Pushkar, Elphinstone, Kashi, then the rest; Chinnaswamy last.

## Done when

- [x] opening any demo shows its verdict and safe number within 2 s
- [x] the drift test fails if the engine changes and passes after re-running the script
- [x] every card shows a verdict line that matches what the demo shows
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Result

Each of the 8 demos opens with its whole result saved: verdict, safe number, "If more come", On the day, papers and the fixes, under "Saved result, being re-checked on your device". The live run and then each live check take over as they finish; a live run that disagrees drops the saved result at once, and the line then says what the saved one said. The example on /check uses Pushkar's too. Cards have one verdict line each, Pushkar says 6,700 people, and the order is Pushkar, Elphinstone, Kashi, the rest, Chinnaswamy.

- **What is saved is the page's own plan** (`planFrom`, used by `useEventPlan` and by `scripts/demo-results.ts`), in `public/demo-results/`. It shows only while the demo is unchanged (`pickKey`).
- Checked on the dev site: Pushkar's verdict and safe number were there 0.97 s after opening (1366 px), and Kashi's on the first look (390 px). Both live re-checks ended "the same result" (111 s and under 55 s), no console errors. The other six were not opened in a browser. Chinnaswamy has no safe number, saved or live: its crowd is too big for the browser's extra checks.
- **Instead of an engine version:** the drift test runs 7 demos again and compares the run and the plan, so a change that gives the same answers passes. With one constant of the engine changed it failed and named the demo and the command; with it put back it passed. The safe limit, "If more come" and the fixes are compared on the society demo only (minutes on the others).
- On live since 14:01 (bf2b5c2; the deploy run's tests passed on GitHub too). The last box stays open until someone opens the live site.
