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

- [ ] on the society demo, the plan prints on one A4 page (print preview)
- [ ] banner pages show the right arrows for the society demo
- [ ] the WhatsApp link opens with the message text
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
