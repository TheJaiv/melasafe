# B13 Demos page

- Lane: B (app)
- Depends on: B07, A11
- Files: src/demos/DemosPage.tsx, src/demos/demos.ts, src/demos/demos.test.ts, src/demos/demos.css, src/App.tsx (route and ?demo= hook), src/app/Shell.tsx (link)
- Owner: Jaiv (lane C agent, MacBook). Jaiv asked for this; lane C waits on A10, so lane C builds it.
- Started: Fri 11 Dec 21:49 IST

## Goal

A page at /demos listing ready-made venues, so judges can try several events with one click each.

## Interfaces

- Produces: `/demos` shows cards for the Pushkar demo (real venue, estimated crowd), the example temple, and four generated venues built from invented events (C04) with A11's `generateVenue`: a temple compound, a mela ground, a lane pandal and a ghat, each with its event's scenario. Each card links to `/?demo=<id>`; the main app opens that venue with its scenario and runs it (same path as the "Open the temple demo" button). Generated venues are labelled as made-up layouts.

## Done when

- [ ] /demos lists six demos and each one opens and runs in the main app
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
