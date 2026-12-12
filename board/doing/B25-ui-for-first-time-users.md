# B25 The app makes sense to someone who has never seen it

- Lane: B (app), cross-lane
- Depends on: nothing
- Files: src/App.tsx, src/app/EventPlanPanel.tsx, src/app/PlanPanel.tsx, src/app/PlaceSearch.tsx, src/app/newPlace.ts (new), src/app/MapLegend.tsx, src/app/EventPlanLayer.tsx, src/index.css
- Owner: Aditya's UI session
- Started: Sat 13:40

## Goal

A non-technical officer or organiser, often on a phone, can tell: is it safe, how many can the place hold, and what do I do. No change to the simulation, numbers or assumptions.

In order:
1. Searching your own place must not carry the Pushkar example onto it.
2. Results: verdict first (visible on a phone), then "What to do now" from the plan's own lines, then Make it safer. Remove the duplicate button and the stale "Press Run" hint.
3. Collapse the plan lists with counts; group identical banners; a jump to Print and share.
4. Label the crush-risk spot on the map; map key closed by default.
5. If time: search placeholder, live total of people, 44 px touch targets on phones.

## Done when

- [ ] 1 to 4 checked at 390 px and 1280 px
- [ ] `npm run check` passes

## Handoff

## Result
