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

- [x] the card matches the `Metrics` of the run
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 22:35 (Shrey): done. `src/app/scoreLines.ts` (wording, tested; named so it does not clash with ScoreCard.tsx on Windows/macOS), `src/app/ScoreCard.tsx`. The Run panel's result box now shows the card, under the mock label.
- Peak line shows its band colour and when it happened; queue length is also given in cars (6 m per car); time to clear wording depends on the scenario mode.
- Checked in Chrome: the card shows 6.0 people/m², 12 min, 400 m, 9.0 min, 75 min, the same as the mock run's Metrics; legend lists the four bands.
- For B09 (compare): reuse `scoreLines(before)` / `scoreLines(after)` to put the numbers side by side.

## Result

Score card with five numbers, plain meanings, band colour on the peak and a band legend.
