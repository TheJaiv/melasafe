# B19 "How we know" on every number, and a /validation page

- Lane: B (app)
- Depends on: A22 (ranges); A24 and D03 for the page's content (show "coming" until they land)
- Files: src/app/HowWeKnow.tsx (new), src/app/EventPlanPanel.tsx, src/app/ScoreCard.tsx, src/validation/ValidationPage.tsx (new), src/main.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Sat 12 Dec 07:20 IST

## Goal

Every headline number answers "how do you know?" on the spot. This is the biggest credibility gain the review found.

## Interfaces

- Each headline number on the plan and score card gets a "How we got this" line that opens to:
  - the arithmetic, for example "Main steps: 4 m × 82 people per minute per metre = 328 a minute. Peak arrivals: 610 a minute." or "Lawn: 1,200 m² × 2 people per m² comfortable = 2,400";
  - the range from A22, for example "Crush risk in 6 of 8 runs; 40 to 58 minutes";
  - the assumptions it rests on (crowd size, arrival window, `dropoffShare`, darshan rate), each editable with a link back to step 2;
  - sources: Fruin, Still, the Green Guide, Weidmann, and the validation page.
- Never show "8.0": show "8 or more (model limit)" when `peakAtCap`.
- `/validation`: a plain SVG chart of `public/validation.json` (ours against the published points), one paragraph per test, and D03's back-test card.

## Done when

- [x] every headline number on the Pushkar plan has its "How we got this"
- [x] /validation renders the chart from the JSON
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 12 Dec 08:00 IST: done. Started while A22 and D03 are still in todo, as the task allows ("show coming until they land").
- `src/app/numbersText.ts` (+10 tests): `peakText` ("8 or more (model limit)" at `MAX_PER_M2`), `peopleArithmetic`, `arrivalArithmetic` (rush = 60% in the middle fifth, as `arrivalTimes` in crowd.ts), `queueArithmetic` (darshan rate against busiest arrivals), `gateArithmetic` (width × 82 a minute), `areaArithmetic` (target area × 2 comfortable and × 5 crush), `crushArithmetic`, `rangeText` (A22's `RunRange`, or "One run only ... not worked out yet"), `parkingArithmetic` (cars × (1 − dropoffShare) + two-wheelers × 0.3 of a space, as traffic.ts), `assumptions`, `SOURCES`. Named numbersText, not howWeKnow.ts: Windows clashes it with `HowWeKnow.tsx`.
- `src/app/HowWeKnow.tsx` + `howWeGotThis.css`: a closed `<details>` "How we got this" with the lines, the range, the assumptions (button "Change them in Your event" goes to step 2) and the sources with a link to /validation. Used under the plan verdict, under Parking, and in the score card (`ScoreCard` takes an optional `range`, not passed yet).
- "8.0" is gone everywhere: score card, Make it safer compare rows (`fixCompare.ts`) and the local safety plan text in English and Hindi (`plan.ts`).
- `/validation` (`src/validation/ValidationPage.tsx`, `chart.ts` +3 tests, `validation.css`): fetches `public/validation.json`, two SVG charts in black and grey (speed against density with Weidmann; gate flow against width with Seyfried, Kretz and the Green Guide line), the setup and the summary paragraphs from the JSON, full citations with links, and a "Back-test on a past crush: coming" card. Linked from the front page and tool footers. Routing is in `src/app/flow.ts`, so `src/main.tsx` was not touched.
- Checked: headless Edge on the production build, 1280 and 375 px, Pushkar demo: two "How we got this" blocks with the numbers above, no "8.0" on the page, the Change button opens Your event, the score card shows "8 or more (model limit)"; /validation draws 2 charts (14 marks each); no horizontal scroll, no console errors. `npm run check`: 38 files, 329 tests (the first run hit the vitest start-up flake, the rerun passed).
- **When A22 lands:** the plan's block already shows `plan.range` (from A18's `buildEventPlan`). To show it on the score card too, pass the range to `<ScoreCard range=...>` in `ScenarioPanel.tsx`'s Summary.
- **When D03 lands:** replace the "coming" card at the bottom of `ValidationPage.tsx` with its result.
- Pushkar's numbers show the darshan rate (40 a minute, an assumption from A21) against 125 arriving a minute at the busiest: that queue, not the 4 m steps (328 a minute), is what drives its crush risk.

## Result

Every headline number on the plan and the score card has a "How we got this" with its arithmetic, assumptions and sources; the peak at the model ceiling reads "8 or more (model limit)"; /validation draws our model against the published measurements from `public/validation.json`.
