# D03 Back-test: a real crush, and the same day with precautions

- Lane: C (lane D is free; a lane D agent takes it only if lane C has not started)
- Depends on: A14, A19, A22 (done); A23 for metering fixes if it lands in time
- Files: src/shared/backtest.ts (new), src/shared/backtest.test.ts (new), src/demos/demos.ts (one card), src/app (the /validation section), docs/backtest.md (new)
- Owner: Jaiv (lane C agent, MacBook; lane D is free, DECISIONS 00:10)
- Started: Sat 12 Dec 09:33 IST

## Goal

Jaiv: "i hope to see an irl example in that this happened irl but if these precautions were taken it might be saved using our system".

Rebuild one documented crowd crush from public reports. Run it as it happened and show whether MelaSafe flags the place and the time where it happened. Then run the same day with precautions that could have been ordered beforehand, and show the difference as a range. This is the demo's opening after the 15-second problem slide.

## Interfaces

- Pick ONE, in this order. Take the first whose public reports give usable widths, crowd numbers and timing, and write the choice and why in DECISIONS.md:
  1. Shirgao, Goa, Lairai Devi jatra (3 May 2025): a temple festival on a narrowed sloping path; the probe called it entirely preventable (https://scroll.in/latest/1082359/goa-temple-stampede-that-killed-6-was-entirely-preventable-says-probe-report).
  2. Tirupati token counters (8 Jan 2025): people held in an enclosure rushed when a gate opened; this matches a holding area with metered release.
  3. New Delhi railway station (15 Feb 2025): footbridge stairs; afterwards ticket sales were capped to the station's capacity (https://www.tribuneindia.com/news/india/probe-found-person-with-big-headload-fell-on-others-led-to-stampede-at-new-delhi-station-govt).
  4. Elphinstone Road footbridge, Mumbai (29 Sep 2017).
- Do not pick Hathras (2024) or the Rajghat bridge, Varanasi (2016): those crushes came from a rush towards a vehicle and from a moving procession, which the model does not simulate. They are facts for the problem slide only.
- Three runs, each as a range (A22's `simulateRange`):
  - **As it happened:** the reported layout, crowd and arrival timing.
  - **The permission check:** what the safe limit (A14, A28) says this layout holds, against the crowd that came.
  - **With precautions:** only things that could have been ordered beforehand, found by Make it safer or recommended by the inquiry (keep the path clear of stalls, one-way flow, staggered arrivals, and meter entry or a holding area once A23 lands). Name each one.
- `docs/backtest.md`: every input with its source (inquiry report, news article, OpenStreetMap, photos), every assumption marked as one, and the label "approximate reconstruction from public reports".
- A card on /demos and a section on /validation: where and when the model reaches crush density, against the reported place and time; then the precautions run beside it.
- Wording: factual and respectful. No victims' details, no blame. Say "the model suggests the risk might have been lower", never "would have saved lives". If the model does NOT flag the place or the time, say so plainly and show it anyway: that is still a result, and it goes in the deck as a limitation.
- Deadline: the Sat 18:00 freeze. If the first choice has no usable widths by 12:30, move to the next.

## Done when

- [ ] the three runs show on a demo card, with ranges
- [ ] docs/backtest.md lists a source for every input
- [ ] the result, flagged or not, is in DECISIONS.md for the deck
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
