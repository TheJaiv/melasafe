# B31 Crowd heatmap on the /check answer

- Lane: B (app), before the Sat 18:00 freeze
- Depends on: B26
- Files: src/app/simple/ only
- Owner: Aditya's simple-flow session
- Started: Sat 17:05

## Goal

Asked for by the team (passed on by Aditya): the last screen of /check should show where the crowd packs, like the back-test map on /validation, so nobody has to open the Expert view, change view and run it.

## Done when

- [x] the answer screen shows a heatmap with no extra click
- [x] a test for the pure part
- [x] `npm run check` passes

## Handoff

- Code: `src/app/simple/crowd.ts` (pure, tested in `crowd.test.ts`) and `CrowdMap.tsx`. Drawn from the frames of the run /check already does: black = 5+ people/m² (darker lasts longer, same count as the back-test maps), amber = 3 to 5, grey = walked.
- Not done: the /demos cards and the Expert view's demos still run before showing anything (parked; the request was clarified to /check).
- For B30: /check does not go through App.tsx's simulation layout, so buildings will not block there unless `src/app/simple/SimpleFlow.tsx` or `Answer.tsx` adds them too.

## Result

The last screen of /check shows where the crowd packs, with no extra click.

Update 17:35: the building gap noted above is closed (commit ecc152b). `Answer.tsx` runs a drawn place through `withBuildings`, and `CrowdMap.tsx` draws the buildings.
