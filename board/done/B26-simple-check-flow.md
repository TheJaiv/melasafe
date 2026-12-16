# B26 Simple 4-step check at /check

- Lane: B (app)
- Depends on: nothing new (uses B16, B22, B25)
- Files: src/app/simple/ (new), src/app/flow.ts and src/App.tsx (the route only)
- Owner: Aditya's simple-flow session
- Started: Sat 15:55 IST

## Goal

Jaiv asked for a much simpler way in, beside the current app. /check asks one question per screen (place, where people go and come from, how many and how long, the answer), for a non-technical organiser or officer on a phone. Nothing existing is redesigned or removed, and /check stays unlinked until Jaiv has tried it.

## Done when

- [x] A new place goes from search to an answer in the 4 steps, with no console errors
- [x] The Pushkar example at /check agrees with the Expert view
- [x] npm run check passes, with tests for the new pure functions
- [x] Screenshots of each step at 390px and 1280px sent to Aditya

## Result

/check is live on main, unlinked. A new place goes from search to an answer with no console errors; the Pushkar example gives the Expert view's verdict, limit (about 1,600 to 1,700), crush window (5:51 to 7:30 AM) and 12 volunteers.

## Handoff

- Code: `src/app/simple/` (pure parts and tests in `simple.ts`). Outside it only the route: `src/App.tsx` (lazy import), `src/app/flow.ts`.
- The example runs the full Pushkar demo (cars included). A person's own drawing is on foot, counted as a rush like the Expert view's default, and its limit reads "on open ground".
- Added beyond the brief: a "Starting at" time (default 6 PM), so the clock times on the answer are not made up; a list of what you get on screen 1; links to the demos, /validation and the Expert view.
- On a person's own drawing the guest message is hidden (it speaks of parking that was never asked about). The printed plan says what was not counted.
- Not done: linking /check from anywhere (Jaiv tries it first); banners, cards and the annexure printed from /check carry no "not counted" line on banners or cards; not tried on a real phone.
