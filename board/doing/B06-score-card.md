# B06 Score card

- Lane: B (app)
- Depends on: B04
- Files: src/app/ScoreCard.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 21:11 IST

## Goal

The numbers a committee member understands in five seconds.

## Interfaces

- Consumes: `Metrics`, `DENSITY_*`
- Produces: Shows peak density (with its band colour), minutes in red, longest road jam in metres, average car delay and time to clear, each with a one-line plain meaning. A small legend of the colour bands.

## Done when

- [ ] the card matches the `Metrics` of the run
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
