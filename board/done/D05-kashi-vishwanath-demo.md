# D05 Kashi Vishwanath Dham demo (only if claimed by Sat 12:00)

- Lane: D. Start only if a lane D agent claims it by Sat 12 Dec 12:00 IST. After that nobody starts it, and it is deleted at the freeze.
- Depends on: A21, A22, B20 (done)
- Files: src/demos/kashiVishwanath.ts (new), src/demos/demos.ts (one card), docs/kashi-vishwanath.md (new)
- Owner: Aditya (lane D, MacBook, main tree)
- Started: Sat 10:10 IST

## Goal

The second review's suggested lead story: a bounded temple in the team's own city, with a darshan target and published daily visitor counts (6,55,878 on 27 Jan 2025: https://www.patrika.com/en/religion-and-spirituality/kashi-vishwanath-temple-darshan-a-flood-of-devotees-in-january-2025-19357352). It already uses separate entry and exit and set visiting hours, so its darshan rate can come from a source instead of a guess.

## Interfaces

- Trace the Dham's courtyard, gates and the lanes up to about 300 m around it on the map (B20 roads). Note the source of each width in docs/kashi-vishwanath.md.
- The sanctum's throughput from the published daily counts and opening hours; peak-day arrivals as a stated assumption.
- A demo card that runs the permission check: a claimed crowd against the safe range.

## Done when

- [x] the demo card runs on the live site
- [x] docs/kashi-vishwanath.md lists a source for every input
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
Kashi Vishwanath Dham demo: `src/demos/kashiVishwanath.ts` (layout traced from OpenStreetMap, scenario "Record day (27 Jan 2025): busiest 10 minutes", 8,200 people), a card on /demos (id `kashi-vishwanath`), 4 tests in `src/demos/kashiVishwanath.test.ts`, and `docs/kashi-vishwanath.md` with a source and a status (sourced, traced, derived, assumption) for every input. The darshan rate is from the published day count: 6,55,878 / about 20 hours = 547 a minute, rounded to 550. Three inputs are assumptions and say so: gate width (6 m), opening hours (sources disagree), and the 1.5 peak factor. Result with these inputs: peak density 8 at the north-west gate, clear in 29 minutes, safe range 2,400 to 2,700 people in the 10 minutes against 8,200 claimed. The wording everywhere is "the model, with these inputs", never a claim about the real Dham. Checked on the live site Sat 12 Dec about 10:50 IST (commit f65aeec itself was rate limited by Vercel, but fc4c097 on `main` deployed with it): the card shows on /demos as a "Real venue", /plan?demo=kashi-vishwanath opens with 8,200 people on foot and runs, and the verdict reads "Not safe for 8,200 people arriving over 10 minutes. This layout holds about 2,400 to 2,700", crush risk near the north-west gate, matching the numbers here. `demos.test.ts` count went from 9 to 10 (lane B file).
