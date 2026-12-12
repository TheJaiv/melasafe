# B28 Check my event starts empty; phone credit line; Chinnaswamy map

- Lane: B (app), before the Sat 18:00 freeze, alongside lane B's own UI fixes (the look is lane B's call, DECISIONS 15:50)
- Depends on: nothing
- Files: src/app/Home.tsx or src/App.tsx (the start), src/app/MapView.tsx (credit control), the map key component, src/app/editor (gate labels)
- Owner:
- Started:

## Goal

From the fourth review:
- "Check my event" opened the last demo's drawing (Chinnaswamy, 4,324 shapes), and opening a demo silently replaces a user's own saved work.
- On a phone, in See the crowd, the Pause and speed buttons sit under the map credit line.
- On the Chinnaswamy card the map key opens by itself over half the map and repeats "Inside the stadium grounds" dozens of times, and the gates have no labels.

## Interfaces

- "Check my event" starts with an empty place, or asks "Continue your plan / Start new" when a saved plan of the user's own exists. A demo never overwrites the user's own saved plan (Sunday if this part takes longer).
- MapLibre's attribution control with `compact: true`.
- The map key lists each label once and skips elements whose id starts with `mask-`; it stays closed until opened.
- Gate labels ("Gate 7") are drawn at a readable zoom when a layout has 10 or more gates.
- Note from the review, for the look: IBM Plex Sans has no Devanagari, so Hindi text falls back to another font partway down the page.

## Done when

- [ ] "Check my event" from the front page opens an empty place after any demo
- [ ] at 375 px the playback controls are clear of the credit line
- [ ] the Chinnaswamy map key is short and its gates are labelled
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
