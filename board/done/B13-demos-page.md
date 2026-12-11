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

- [x] /demos lists six demos and each one opens and runs in the main app (checked locally: ghat, lane pandal and Pushkar open, run and show the score card)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 21:55: done. For lane B, what changed in your files: `App.tsx` has the `/demos` route, a `?demo=<id>` effect that clears the URL and calls `openDemo(layout, scenario, madeUp)`, and a `planView` state saved in localStorage (`melasafe.planView.v1`). `MapView` has `plain` and `onShowRealMap` props: plain hides the style's own layers (streets, buildings, labels) and shows a note. `Shell` footer links to Demos. `index.css` has `.map-note` and `.link-button`.
- Why plan view: Jaiv saw that generated venues' roads and buildings did not match the real streets under them. Made-up venues (generated and the sample temple) now open with the real map hidden. Picking a place in Place search, or the Pushkar demo, turns the real map back on.
- Generated demos use the same seeds as `<eventId>-v1` in `ai/data/batch_in.jsonl`, so they are the venues the training data was built on.

## Result

/demos lists six venues (Pushkar, the sample temple, and four generated from invented events); each opens in the app and runs, made-up ones in plan view.
