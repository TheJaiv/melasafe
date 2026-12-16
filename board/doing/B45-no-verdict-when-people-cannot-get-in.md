# B45 No verdict when people cannot get in

- Lane: B (results); the stuck count comes from the engine's metrics
- Depends on: nothing
- Files: src/app/results/, src/app/simple/, src/sim/eventPlan.ts (read only unless lane A agrees)
- Wanted on live by: Thu 17 Dec, 2 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner: Aditya (lane B agent, MacBook)
- Started: Wed 16 Dec 13:00 IST

## The bug (found by the 16 Dec review, confirmed)

/check, search "Brahma Temple Pushkar", tap the temple, tap its east edge as the entrance, way in to the south-east, 6,700 people, Check. The result says **"No crush risk found in this rough check"**, **"Holds safely about 25,000 to 26,800"**, "0 people per m²", and "If more come" says 3× is fine. Papers and Share repeat it. Only a small line says "6700 people had no way through". Nobody got in, so nothing was tested. Screenshot: review-ux/pushkar/10-result-done.png in the coordinator's scratch folder.

## The change

- If more than 5% of the people never reach the place (the same number the "had no way through" line uses), there is **no verdict**: the header says "Could not check: most people cannot reach the place", in the verdict's place and size, and says what to do: "Move the entrance to an edge people can walk to, or mark it as open ground."
- Hide the safe number, crush risk, "If more come", On the day, Papers and Share results for that run (their cells in the strip say "Needs a way in"). Offer "Change answers" (back to the entrance step) as the main button.
- Between 1% and 5% stuck: keep the verdict, but show the stuck line right under it, not below the fold.
- The Full planner gets the same rule.

## Done when

- [ ] a test: a layout where most people cannot reach the place gives no verdict, no safe number and no papers
- [ ] a test: under 1% stuck changes nothing
- [ ] the review's steps above now end on the "Could not check" screen
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors
