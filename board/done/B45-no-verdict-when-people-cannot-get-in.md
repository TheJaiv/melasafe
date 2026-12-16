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

- [x] a test: a layout where most people cannot reach the place gives no verdict, no safe number and no papers
- [x] a test: under 1% stuck changes nothing
- [x] the review's steps above now end on the "Could not check" screen
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Result

More than 5% with no way through gives no verdict, on the Quick check and the Full planner: "Could not check", what to do, and a button back to the entrance ("Edit the place" in the planner). No plan is made from such a run (`useEventPlan`), so there is no safe number, paper or share text, also not from a `#papers` link. From 1% to 5% the line stands right under the verdict. The rule is in `src/app/results/reach.ts`. None of the 12 demos has anyone stuck, so no demo changed.

- **To see it:** /check, "Brahma Temple Pushkar", tap the temple, tap **"Undo, use a small square"**, Next, tap the square's east edge, Next, tap south-east, Next, 6700, Check. Without the Undo the whole building is marked, its east side can be walked to, and there is a real verdict.
- Two wordings beyond the task: "too many people" instead of "most people" when it is half or fewer, and "cannot get out" for an event where everyone leaves.
- The count is read from the engine's warning sentence; engine.test.ts holds that wording.
- Checked on the dev site, not the live one: /check at 1366 and 390 px, /plan at 390 px, no console errors. Not on live yet: 81f3d63. The last box stays open until someone looks at the live site.
