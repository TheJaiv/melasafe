# B07 Example venue button

- Lane: B (app)
- Depends on: B03
- Files: src/app/ExampleButton.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 21:12 IST

## Goal

One click loads a ready-made venue and scenario, for the demo and for judges.

## Interfaces

- Consumes: `src/shared/examples.ts`
- Produces: Loads `exampleTemple` and `exampleEveningRush` and the cached roads `public/venues/example.roads.json` (from A06) if present.

## Done when

- [x] one click from a fresh browser shows the example and Run works
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 22:50 (Shrey): done. `src/app/ExampleButton.tsx` ("Open the temple demo", top of the Place step) and `src/app/exampleVenue.ts` (tested). One click loads `exampleTemple` + `exampleEveningRush`, switches to the Run step and starts the run, so judges see the crowd move with no other clicks.
- Roads: fetches `/venues/example.roads.json` (3 s timeout) and uses it only if it parses as a RoadNetwork; otherwise keeps the built-in example roads. That file does not exist yet (A06). Vite answers a missing file with index.html, which `parseRoads` rejects.
- `Shell` is now controlled: `App.tsx` owns the current step (`step` / `onStep`), so code can move the user to another step.
- Checked with a fresh Edge profile on the production build (1280 px and 390 px): one click -> Run step, score card 6.0 people/m², mock label, playback clock moving, disclaimer visible, no console errors.
- Note for B08: the example's origin puts the temple on a flyover next to Maitri Hospital. The real demo venue (H03) should replace it.

## Result

One-click temple demo: loads the example venue and evening rush (plus cached roads when A06 adds them) and runs it.
