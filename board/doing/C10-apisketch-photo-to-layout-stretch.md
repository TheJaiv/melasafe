# C10 /api/sketch: photo to layout (stretch)

- Lane: C (AI, Adaption, status)
- Depends on: C03
- Files: api/sketch.py
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 21:09 IST

## Goal

Read a photographed paper plan into layout elements.

## Interfaces

- Produces: POST an image; call a hosted vision model (for example `gemma-4-31b-it`) asking for `LayoutElement` JSON in metres relative to the image centre with a scale the user confirms; validate and return.

## Done when

- [ ] a clear test drawing gives the right number of gates and walls

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
