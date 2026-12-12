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

- [ ] the demo card runs on the live site
- [ ] docs/kashi-vishwanath.md lists a source for every input
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
