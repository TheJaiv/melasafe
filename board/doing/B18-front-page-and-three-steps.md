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

- [ ] from `/`, "See an example plan" shows a real (not mock) plan in one click
- [ ] the three steps work end to end on the society demo, at 375 px too
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
