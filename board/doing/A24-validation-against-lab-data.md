# A24 Validation against published experiments

- Lane: any (prefer D, then C while jobs run). Writes only the files below.
- Depends on: none
- Files: scripts/validate.ts (new), src/sim/validate.test.ts (new), public/validation.json (new)
- Owner: Jaiv (lane C agent, MacBook), while C05c waits on A21
- Started: Sat 12 Dec 00:05 IST

## Goal

Answer "how do you know?" with the standard tests crowd models are checked against, so the deck can show one chart and the app a /validation page.

## Interfaces

- Bottleneck test: a room emptying through an opening of 0.8, 1.0, 1.2, 1.6, 2.0 and 2.5 m with 200 people. Measure the flow (people per second) once it is steady. Compare the specific flow (per metre of width) with published bottleneck experiments (for example Seyfried et al. 2009 and Kretz et al. 2006) and with the 82 people per minute per metre the Green Guide uses.
- Speed and density: people walking along a 4 m corridor at set densities from 0.5 to 5 per m². Compare walking speed with Weidmann's 1993 fundamental diagram.
- `public/validation.json`: our points, the reference points or curve, the source of each reference (full citation), and the deviation in %. Reference values must come from the papers or a cited secondary source, never invented; if a value cannot be found, leave it out and say so.
- The test fails if a future change moves our numbers by more than 15% from what this task records.

## Done when

- [ ] `public/validation.json` exists with both tests and sources
- [ ] DECISIONS.md has one line on how close we are, honestly
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
