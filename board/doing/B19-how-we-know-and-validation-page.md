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

- [ ] every headline number on the Pushkar plan has its "How we got this"
- [ ] /validation renders the chart from the JSON
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
