# B11 Polish, phones and first-run guide

- Lane: B (app)
- Depends on: B09
- Files: src/app/*, src/index.css
- Owner: Shrey (lane B agent, Windows laptop, helper agent)
- Started: Sat 12 Dec 01:40 IST

## Goal

Make it clear and calm on a laptop and a phone.

## Interfaces

- Produces: Follow the look rules in AGENTS.md. Short first-run hint per step. Check 375 px wide. Keyboard focus visible. Every mock label correct.

## Done when

- [x] the full flow works on a 375 px wide screen
- [x] no console errors
- [x] `npm run check` passes

## Suggestion from Aditya (Fri 11 Dec): more icons and action buttons at each step

Not a requirement, so pick what fits the time. Keep to the look rules in AGENTS.md: no emoji, neutral colours. Use small inline line-icon SVGs (no icon package unless a line is added to DECISIONS.md), always with a text label beside the icon so the meaning does not rely on the icon alone, and a visible focus ring.

- **Every step:** a Back and a Next button at the bottom (Next names the next step, for example "Next: Scenario"), and an icon in each step tab.
- **Place:** "Load the Pushkar demo" (the B07 button) as the main action, "Search a place", "Use my location".
- **Draw:** one icon button per element (gate, wall, barrier, stall, parking, drop-off, entry point, target), plus Undo, Redo, Delete and "Clear all". Show which tool is on.
- **Scenario:** preset buttons (Normal, Rush, Everyone leaves) that fill the numbers, then small plus and minus steppers for walkers and cars.
- **Run:** a clear Run button that turns into Cancel while running, then Play, Pause, Restart and a speed choice (1x, 2x, 4x) under the map.
- **Fix it:** "Find safer layouts", then on each of the 3 results Apply, Compare and Undo, with an icon for the kind of fix (wider gate, new exit, moved drop-off).
- **Plan:** language buttons (English, Hindi and the rest), Copy, Print or Save as PDF, and a Share button.
- **Score card:** keep the five numbers but add a small icon for each (crowd, time in danger, queue, delay, time to clear) next to the band colour.

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

Done (Sat 12 Dec, helper agent, branch `worktree-agent-aed9cc610af0d439a`, not pushed; the parent agent merges):

- **Empty map on the society demo (fixed).** Cause: `MapView` moved the camera with `fitBounds`, which MapLibre runs as `flyTo`. The map starts at the last saved layout (Pushkar by default), the society is about 900 km away, so the camera flew for about 10 s from zoom 17 and the venue was a dot meanwhile. In plan view the real map is hidden, so nothing showed until the map was touched (touching it stops the flight). It only happened when the saved layout was far from the demo. Fix: one option, `animate: false`, in `MapView.tsx` (a place change now jumps; this also applies to place search).
- **Phones (375 px), `src/app/phone.css`, imported last in `main.tsx`.** Run timeline: scrubber on its own row, Play, clock and speeds on one row. Compare: the timeline is a row under the two maps instead of covering the lower one. Map key and plan-view note: one column, so they cannot overlap whether the key is open or closed. Everything is inside `@media (max-width: 720px)`; the desktop look is unchanged.
- **Keyboard focus:** one `:focus-visible` rule (2 px dark ring, 2 px offset) for `.btn .tool .step .plan-item .link-button`, links and summaries. Text fields keep the browser's own ring (they match `:focus-visible` on a click too, so a custom ring would have changed the desktop look). Checked with real Tab presses on every step.
- **First-run hint:** one line per step with "Got it", in `FirstRunHint.tsx` and `hints.ts` (tested in `hints.test.ts`), shown under the step text in `Shell.tsx`. One localStorage key, `melasafe.hints.v1`, holds the dismissed step ids.
- **Mock labels:** `isMockMetrics` now checks every number `mockSimulate` returns (before, a real run with peak 6 and queue 400 m would be called mock), and its label no longer says the real simulator "is not connected" (it is). The "Mock plan" label is tied to `!buildEventPlan`, so it disappears by itself when A18 lands. The template safety plan is labelled by the "Written by" line, plus a boxed note when the service was unreachable. Those two files (`EventPlanPanel`, `PlanPanel`) were left alone.

How it was checked: `npx tsc -b`, `npm run check` (28 test files, 237 tests pass). Real headless Edge on the built site, 375 and 1280 px: the society demo (`/?demo=society`) and "Open the temple demo", every step Place to Plan including Fix it search and Check and compare; 3 fresh-profile loads at each width showed the venue fitted straight away; no horizontal overflow and no overlap between note, key, timeline and zoom buttons at 375 (key open and closed); 1280 screenshots match the earlier ones except the hint line and the map fix; no console errors.

Left / gotchas:
- MapLibre warns "Image atm/swimming_pool could not be loaded" (the OpenFreeMap style lacks those icons). They are warnings, not errors, and harmless.
- On a real map on a phone, MapLibre's attribution text stays open (2 lines) until the first drag. Not changed (standard behaviour and the licence text).
- On a very slow connection, plan view still shows the shapes only after the base tiles load (MapLibre `load` event). Using `style.load` was tried: the pins then appeared before the shapes, which looked worse, so it was reverted.

## Result

Hints, phone layout fixes (timeline, compare, key and note), focus rings, the empty-map fix and the mock-label checks are done and verified at 375 and 1280 px.
