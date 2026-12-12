# B16 Event plan screen

- Lane: B (app)
- Depends on: none to start (use a fixture), A18 to finish
- Files: src/app/EventPlanPanel.tsx (new), src/app/EventPlanLayer.tsx (new), src/app/eventPlanFixture.ts (new), src/app/Steps.tsx, src/app/Shell.tsx, src/app/ScenarioPanel.tsx, src/app/scenario.ts, src/app/scenario.test.ts
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Sat 12 Dec 00:05 IST

## Goal

After Run, the first thing on screen is the answer, not the animation: is it safe, how many people the place holds, and what to do. That means where cars park, where banners and barricades go, where volunteers stand, and when.

## Interfaces

- Consumes: `buildEventPlan` (A18), `safeLimitInWorker` (A14), the `EventPlan` types.
- Scenario panel: a "Start time" field (HH:MM, default 18:00) stored in `Scenario.startClock`. Add `clockAt(startClock: string | undefined, atMin: number): string` to scenario.ts, for example `clockAt('19:00', 40)` gives "7:40 PM".
- Top line, for example: "Not safe for 1,200 people. This layout holds about 800 at once. Crush risk at the main gate, 7:40 to 8:10 PM." Show "Checking how many it holds..." while the worker runs.
- Map layer: numbered markers P1... (parking, with carsParked out of capacity), S1... (banners, arrow turned to `headingDeg`), B1... (barricades as thick dashed lines), V1... (posts, with the number of people). Neutral dark markers; only the density and road colours are strong.
- Lists beside the map, in this order: Parking (with "40 cars will not fit: ..." when `overflowCars` > 0), Banners, Barricades, Volunteers, Timeline in clock times. Clicking an item moves the map to it.
- The "Plan" step becomes this screen, with the B10 safety-plan text under it, and Run lands here when it finishes. Playback stays available as "See the crowd". When an event plan exists, its posts replace the safety plan's volunteer pins.
- Until A18 is in `board/done/`, show the fixture with a "mock plan" label.

## Done when

- [x] on the Pushkar demo and the society demo (C13), the screen shows the verdict, the safe limit and all five lists with their markers (Sat 12 Dec, headless Edge: real plan, no mock label; Pushkar "Not safe for 6,700 people. This layout holds about 1,733 at once." with 29 map markers; society "Tight for 920 people. This layout holds about 3,436 at once. 82 cars find no parking." with 34)
- [x] `clockAt` test passes; the screen works at 375 px
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 12 Dec 00:50, lane B: screen built, waiting on A14 and A18 for the first box.
  - Files: `EventPlanPanel.tsx` (verdict line, See the crowd, Parking / Banners / Barricades / Volunteers / Timeline; clicking an item flies the map there), `EventPlanLayer.tsx` (P/S/V/B pins, sign arrows turned to `headingDeg`, barricades as thick dashed lines, `MapFocus`), `eventPlanView.ts` (`verdictLine`, `crushWindow`, `nearestLabel`), `eventPlanFixture.ts` (`mockEventPlan`, made from the layout and run, labelled "Mock plan"), `useEventPlan.ts`.
  - `useEventPlan` picks up `buildEventPlan` and `safeLimitInWorker` from `src/sim` by name as soon as lane A exports them, then the mock label and the fixture go away by themselves. Until A14 lands the verdict line has no "holds about N" part.
  - Scenario: Start time field (`startClock`); `clockAt` in scenario.ts; `normalizeScenario` drops a broken time; `inputKey` ignores `startClock` so changing the time does not make the run stale. `kartikPurnimaMorning` got `startClock: '05:00'` (shared examples, optional field).
  - Run now lands on the Plan step when it finishes; the B10 safety plan text sits under the event plan; its volunteer pins are hidden when an event plan exists. The real event plan (not the mock) goes to `/api/advise` as `eventPlan`. Map key shows the P/S/B/V symbols on the Plan step (folded by default there).
  - Checked in headless Edge on the society and Pushkar demos at 1280 and 390 px, no console errors.
  - Next: when A14 and A18 are in done, open both demos, check the safe limit shows, tick box 1, move to done.

## Result

The event plan screen shows lane A's real plan (A14 safe limit, A18 plan) on both demos; a tight verdict now names its reason when it is the parking.

Sat 10:30, after DECISIONS 09:45: the limit reads as A28's range, rounded, for the same arrival pace ("Not safe for 6,700 people arriving over 2 hours. This layout holds about 1,600 to 1,700 in the same time."), never "at once"; A28's reason line sits under the verdict and first in How we got this. Checked on Pushkar and Shanti Vihar, no console errors.
