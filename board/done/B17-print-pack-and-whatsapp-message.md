# B17 Print pack and WhatsApp message

- Lane: B (app)
- Depends on: B16 (C11 for translated texts; use templates until it is done)
- Files: src/app/PrintPack.tsx (new), src/app/print.css (new, or `@media print` in src/index.css), src/app/EventPlanPanel.tsx
- Owner: Shrey (lane B agent, Windows laptop, helper agent)
- Started: Sat 12 Dec 01:40 IST

## Goal

Things the organisers can hand out the same day: a one-page plan for the police, the guards and the notice board; banners to print; duty cards for volunteers; and a message for guests.

## Interfaces

- "Print plan": one A4 portrait page with the title, date and start time, the verdict and safe limit, a map image (`map.getCanvas().toDataURL()`, so render with `preserveDrawingBuffer` or capture once on export), and the five lists in short lines. Use `window.print()` with print CSS; no PDF library.
- "Print banners": one A4 landscape page per banner, with a huge arrow from `PlanSign.arrow` (not `headingDeg`) and the text in the chosen language with English under it (`SafetyPlan.signTexts` when present, otherwise the label). Text at least 72 pt, readable from 10 m.
- "Volunteer cards": one printable page of small cards, one per post: id, place, duty and time window.
- "Copy message for guests" copies `SafetyPlan.guestMessage`, or a template when it is missing: event, time, which gate, where to park, what to do when lots are full. "Share on WhatsApp" opens `https://wa.me/?text=<encoded message>`, so the user picks who gets it. Nothing is sent automatically.

## Done when

- [x] on the society demo, the plan prints on one A4 page (print preview)
- [x] banner pages show the right arrows for the society demo
- [x] the WhatsApp link opens with the message text
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 12 Dec 00:05 IST, lane B helper agent: B17 built, branch `worktree-agent-a6bfc5320ff442644`, not pushed (the parent merges it).
  - New files: `src/app/PrintPack.tsx` (buttons, message box, the three print views, `MapGrab`), `src/app/printText.ts` + `printText.test.ts` (pure helpers, 24 tests), `src/app/printMap.ts` (map picture), `src/app/printPack.css` (all new CSS, screen and print; `index.css` untouched). Edited: `src/App.tsx` (+14 lines: import, `<MapGrab />` inside `<MapView>`, `<PrintPack>` under the event plan) and `src/app/plan.ts` (+14 lines, see below).
  - File name changed from the task: the helpers are in `printText.ts`, not `printPack.ts`. `printPack.ts` and `PrintPack.tsx` differ only in case, so on Windows and macOS `import './PrintPack'` resolved to the `.ts` file and `tsc` failed.
  - `parsePlan` in `plan.ts` used to drop `guestMessage`, `residentMessage`, `signTexts` and `postCards`, so the print pack could never have used them. It now keeps them (additive, bad rows dropped; tested in `printText.test.ts`). C11 listed `plan.ts` for `localPlan` only, so this should not collide; if it does, keep both.
  - Writing and printing: message = `SafetyPlan.guestMessage`, else a template (event, start time, entry gate, lots in `fillOrder`, what to do when full; its only number is the time). Banner = `signTexts` by id, else `label`; English label under it when the written plan is not English. Cards = `postCards` by id, else `duty`; time window = first to last item on the timeline. The safety plan is passed only when `plan.state.key === planKey`, so after the layout, run or language changes the pack falls back to templates and never mixes texts from an older plan.
  - Event date: there is no date in the data, so the pack has an optional date field. Empty prints a blank line to write on, and the message leaves the date out.
  - Map picture: `MapGrab` (inside `<MapView>`) registers the main map. On "Print plan" `captureMapImage` fits the camera to the venue without animation, waits for idle, reads the canvas inside a `render` callback (no `preserveDrawingBuffer`), crops to the venue, draws the P/S/B/V pins on it (they are page elements, not in the canvas) and puts the camera back (not when it was mid-flight). The image is decoded before `window.print()`. `MapView.tsx` and `Shell.tsx` were not touched (B14 edits them).
  - Print mechanism: the view renders into a portal on `document.body`; `body.print-pack` hides `#root` under `@media print`, set just before `window.print()` and removed on `afterprint`. Ctrl+P on the plain app is unchanged (checked). Named `@page` rules give A4 portrait for plan and cards, A4 landscape for banners. The map height shrinks with the list length (`mapHeightMm`), so the plan page stays on one page.
  - Mock: while `useEventPlan` returns `mock`, the plan page and the cards page carry the "Mock plan" line and each banner's footer says "Mock plan: positions are rough". Disappears by itself when A18 lands.
  - Checked in headless Edge over CDP (`preferCSSPageSize`, print media, PDF read with pymupdf), on the preview build:
    - society: plan 1 page, 595 x 842 pt (A4 portrait); banners 3 pages, 842 x 595 pt (landscape), S1 and S2 straight (up arrow), S3 left (left arrow); cards 1 page.
    - Pushkar (real map, OSM tiles in the picture): plan 1 page, banners 2 pages (S1 straight, S2 left), cards 1 page.
    - Hindi path with `/api/advise` stubbed: Hindi text at 72 pt with the English label under it, card duty from `postCards`, guest message from `guestMessage`; changing the language goes back to the template.
    - WhatsApp link: `https://wa.me/?text=` + the message, `target=_blank`, `rel=noopener noreferrer`; it decodes to exactly the message shown. Not opened in WhatsApp itself (headless, no app).
    - 375 px: no horizontal overflow, buttons wrap, message readable; no console errors in any run.
    - `npx tsc -b` and `npm run check`: 28 test files, 255 tests pass.
  - Not done or limits: (1) "Print plan" is disabled while `checking` (safe limit being worked out), but `safeLimitInWorker` (A14) does not exist yet, so that path and the printed "holds about N" part were not seen live. (2) Pins that share a spot (gate banner, post and drop-off) overlap on the picture, as they do on the screen. (3) The plan page was seen to fit one page on both demos (about 20 list lines); by estimate it holds up to about 40 lines, and a much larger A18 plan would shrink the map to 45 mm and could still spill (not tested). (4) Actual paper output and the browser's own print dialog were not tried; the PDFs come from `Page.printToPDF` with print media.

## Result
Print plan (one A4 page), banners (A4 landscape, one per sign, 72 pt+), volunteer cards and the WhatsApp guest message are built and checked on the society and Pushkar demos; pages say "mock plan" until A18 lands.
