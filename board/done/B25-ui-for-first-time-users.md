# B25 The app makes sense to someone who has never seen it

- Lane: B (app), cross-lane
- Depends on: nothing
- Files: src/App.tsx, src/app/EventPlanPanel.tsx, src/app/PlanPanel.tsx, src/app/PlaceSearch.tsx, src/app/newPlace.ts (new), src/app/MapLegend.tsx, src/app/EventPlanLayer.tsx, src/index.css, and (step 5) src/app/ScenarioPanel.tsx, Assumptions.tsx, editor/EditorPanel.tsx, scenario.ts, eventPlanView.ts, ExampleButton.tsx, hints.ts, PrintPack.tsx, Shell.tsx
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

- [x] 1 to 4 checked at 390 px and 1280 px
- [x] `npm run check` passes

## Handoff

All five done and pushed. Not checked: the live site, a venue drawn by hand from an empty map, the print pack, and the "replace your drawing?" confirm when searching.

Left open, found on the way:
- Arrival times are kept as minutes after Start time, so changing Start time moves "First/Last people arrive" with it.
- The new labels are English only, like the rest of the screens (Hindi is in the printed papers and messages).
- Clock times: the "Sudden rush" hint says everyone comes in one hour (`src/app/scenario.ts`), the verdict says "most arriving within 12 minutes"; playback shows elapsed time, the plan shows clock time.
- On a phone the one-line instruction for a drawing tool sits below the tool list, away from the map.
- Not built from the brief: marker clustering, layer toggles, tapping a map marker to highlight its list line.
- Skipped on purpose: a dark theme (there is none) and centred content (AGENTS.md).

## Result

A new place starts empty; the plan opens with a verdict card and three actions, long lists fold, the crush spot is named on the map, arrivals are clock times with a live total, and the drawing tools are grouped.
