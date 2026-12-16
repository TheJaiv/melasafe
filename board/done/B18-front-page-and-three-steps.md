# B18 Front page and three steps

- Lane: B (app)
- Depends on: B16
- Files: src/app/Home.tsx (new), src/app/Steps.tsx, src/app/Shell.tsx, src/App.tsx, src/main.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Sat 12 Dec 06:25 IST

## Goal

Someone who is sent the link should know in five seconds what this is and see a result in one click. Jaiv approved this flow concept (the look may change later): a front page, then three steps.

## Interfaces

- Front page (`/`), left-aligned, following the look rules: one line on what it is ("Plan where your crowd parks, walks and queues, before the day"), who it is for (melas, temples, pandals, housing societies, college fests), two actions: "Plan my event" (opens step 1) and "See an example plan" (opens the Pushkar plan, already run). Below: what you get (parking, banners, barricades and volunteers, print and share), and the three steps. Footer: "Flags risky spots. Does not certify an event as safe."
- The tool moves to `/plan`. The six steps become three:
  1. **Your place**: search, plan image (B14), draw and roads (B03, B15);
  2. **Your event**: numbers, start time, and an "Assumptions" section with `dropoffShare` and darshan rate (A21), each with a one-line explanation;
  3. **Your plan**: Run lands here (B16); Fix it becomes "Make it safer" inside this step; playback is "See the crowd".
- Keep /demos and /status working.

## Done when

- [x] from `/`, "See an example plan" shows a real (not mock) plan in one click (Sat 12 Dec: one click, Pushkar plan in 18 s, safe limit 12 s later, no mock label)
- [x] the three steps work end to end on the society demo, at 375 px too
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 12 Dec 07:05 IST: built and pushed. Stays in `doing/` for box 1 only.
- **Box 1 is not ticked:** "See an example plan" opens Pushkar and runs it in one click (about 10 s), but the plan is still the labelled mock, because `buildEventPlan` (A18) is not in `src/sim` yet. When A18 lands, `useEventPlan` picks it up by name (B16) and the mock label goes. Check: open `/`, press See an example plan, and confirm there is no "Mock plan" box. Then tick and move to done (together with B16).
- Pages: `src/app/flow.ts` (`route`, `PLAN_HREF`, `EXAMPLE_HREF`, tested in `flow.test.ts`). `/` is the front page (`Home.tsx`, `home.css`), `/plan` is the tool, `/demos` and `/status` unchanged, old `/?demo=<id>` links still open the tool. `/demos` now links to `/plan?demo=<id>`, and the tool clears the URL to `/plan`. Vercel already rewrites every path to index.html.
- Steps: `place` (search, the example, then Draw the place: editor, plan image B14, sketch upload, roads B15), `event` (ScenarioPanel plus `Assumptions.tsx`: drop-off share % on the scenario, and people let in per minute on each target, both blank = the default), `plan`. Inside `plan`, three buttons: Plan (run panel until there is a result, then the event plan, print pack and safety text), See the crowd (run panel and playback), Make it safer (FixPanel, and Compare on the map once a fix is checked). Using a fix goes back to Plan and reruns.
- Removed: the effect that moved Run to Plan when a run finished (a run now starts from the plan step, so it stays there). Hints are per new step id; old dismissed ids are dropped by `readDismissed`.
- Checked: headless Edge on the production build at 1280 and 375 px. Front page, one click to the example plan (about 10 s), See the crowd (timeline), Make it safer, the society demo through all three steps (drop-off 30% saved in the scenario, rerun lands on the plan), /demos, /status and an old `/?demo=society` link. No horizontal scroll, no console errors. `npm run check`: 36 files, 315 tests.
- Not done: no visual restyle (DECISIONS 00:10). The plan step's "See the crowd" appears twice (the view buttons and the button under the verdict); both go to the same place.

## Result

Front page at `/`, the tool at `/plan` in three steps; the example opens the real Pushkar plan in one click.
