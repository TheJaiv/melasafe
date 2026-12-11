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

- [ ] one click from a fresh browser shows the example and Run works
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
