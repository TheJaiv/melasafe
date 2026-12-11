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

- [ ] on the Pushkar demo and the society demo (C13), the screen shows the verdict, the safe limit and all five lists with their markers
- [ ] `clockAt` test passes; the screen works at 375 px
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
