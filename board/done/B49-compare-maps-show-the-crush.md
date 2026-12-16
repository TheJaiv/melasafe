# B49 Before/after maps zoomed to the crush

- Lane: B
- Depends on: nothing
- Files: src/app/Compare.tsx, src/app/results/
- Wanted on live by: Thu 17 Dec, 4 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner: Aditya (lane B session, MacBook)
- Started: Wed 16 Dec 15:15 IST

Make it safer's two maps show the whole 300 m box, so the crowd is invisible, and play starts at 5:13 AM on a different base map from the result's. Zoom both to the crush spot (as the result map does), start 2 minutes before the crush, same base map as the result. Screenshot: review-ux/fix-pushkar/b-compare.png.

## Done when

- [x] on the Pushkar demo the holding-pen comparison shows red on the left and less on the right without any zooming
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Result

Both maps open zoomed to the crush, play from 2 minutes before its worst moment at 1x, and draw the same base map as the result (`src/app/compareView.ts`). Works for the Full planner and the quick check.

- The "different base map" was the change's layout: it carried the map's buildings as drawn stalls. They are taken out before drawing.
- A crush the change only moved somewhere else is kept in view, so it never looks gone when it is not. In a long thin place (Elphinstone's new south gate) the view takes in the new worst spot too.
- The timeline still covers the whole event. Play at the end goes back to the crush, not to the first minute.
- Pushkar's holding pen on the dev server, at 390 and 1366 px: red on the left, green on the right at 5:56 AM, no console errors. The pen still leaves 36 minutes at crush risk later in the run, which the panel says. Other fixes and the quick check were not opened in a browser.
- Not on live yet: 13b3bf8. The last box stays open until someone looks at the live site.
