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

- [x] the three runs show on a demo card, with ranges
- [x] docs/backtest.md lists a source for every input
- [x] the result, flagged or not, is in DECISIONS.md for the deck
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 09:44: first run built on choice 4, Elphinstone Road (2017), before the 09:45 rewrite of this task reached lane C. Chosen then because reports give the bridge's size (5 m by 32 m, Western Railway) and its two exits (2.1 m, The Week); New Delhi 2025 has no published dimensions. `src/shared/backtest.ts` is an exit-all run: 3,000 people (assumed) start on three platforms and leave by the deck and the two exit stairs. The worst crowding is on the exit stairs for every crowd size from 400 to 3,000 (the reported place). All 8 range runs reach crush risk (10.1 to 15.1 min). Fix it: widen the south exit stairs (12.6 to 8.4 min), which is what the inquiry recommended. It also flags 400 people, which is said plainly in `docs/backtest.md`. Checked in the app: `/plan?demo=backtest-elphinstone` runs and says "Crush risk near the south exit stairs to the road (2.1 m), 10:15 to 10:28 AM".
- Gotchas: a gate's side walls on the opening's edges leave one 1 m lane on the 1 m grid (people got stuck there); the walls sit 0.1 m outside. With a road as the target, arriving people pile up where they arrive, so it is an exit-all run instead. `src/sim/engine.ts`: an exit-all run no longer warns "There is no point where people on foot arrive" (it needs none).
- Left for others: the /validation page could link the card (lane B, `src/validation/ValidationPage.tsx`); the A23 on-the-day fix result belongs in `docs/backtest.md` when A23 lands.
- Next (new brief): check Shirgao (Goa, May 2025), then Tirupati (Jan 2025), then New Delhi (Feb 2025) for usable widths, crowd and timing, until 12:30; if none has them, keep Elphinstone. Then add the two missing runs: the permission check (A14 safe limit against the crowd that came) and with precautions (named, ordered beforehand; A23 metering when it lands), each as a range, and a /validation section.
- Sat 09:51: Shirgao, Tirupati and New Delhi checked: none has published widths, so Elphinstone (choice 4) is the first usable one. Added the permission check (`safeLimit`: about 160) and the precaution run (`elphinstoneWiderStairs`, both exit stairs 4.2 m: 5 to 8 min, holds about 720). `elphinstoneResults` holds the numbers; the test re-runs them. Second card on /demos, a section on /validation (replacing lane B's placeholder text). Next, when A23 lands: add a metering run (hold people on the platforms) to `docs/backtest.md` and `elphinstoneResults`.

## Result

Done Sat 09:51. Elphinstone Road back-test with three runs as ranges: as it happened (crush on the exit stairs, 10 to 15 min, 8 of 8), the permission check (holds about 160), and with the inquiry's wider stairs (5 to 8 min, holds about 720). Two /demos cards, a /validation section, `docs/backtest.md`.
