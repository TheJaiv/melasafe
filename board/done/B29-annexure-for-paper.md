# B29 Annexure that works on paper (Sunday)

- Lane: B (app), Sunday before 12:00
- Depends on: B22, B24, D06
- Files: src/app/Annexure.tsx, src/app/annexureText.ts, src/app/annexure.css, src/app/planQr.ts
- Owner: Shrey (lane B session, Windows), at Shrey's request
- Started: Sat 20:56

## Goal

The fourth review rated the annexure 7: it looks like a real government form, but the recommendation is last, there is no map, the QR is about 32 mm with about 121 modules (marginal on a photocopy), a 1,800-character link is printed, sign lines repeat (S10, S12 and S13 read the same), and the Hindi version keeps English cause text.

## Interfaces

- The recommendation ("Approve up to ..., or ... with these conditions") in a box under the title.
- The one-page plan's map after it.
- QR code at 50 mm or more; no raw link printed (the QR and "Download plan file" carry it).
- Identical sign lines merged ("S10, S12, S13: ...").
- Hindi: the cause text and "to" in Hindi too.

## Done when

- [x] Pushkar's annexure prints on 2 A4 pages or fewer with the box, the map and a 50 mm QR (English and Hindi, checked as PDF from headless Edge on the dev server)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

## Result

Recommendation in a box under the title, the one-page plan's map beside a 52 mm QR code, no raw link (the QR and "Download plan file" carry it), identical sign and barricade lines merged ("S10, S12, S13: ..."), the Hindi version with the limit's cause, the range and the times in Hindi (`causeInHindi`, tested; unknown shapes stay in English). To fit 2 pages: 4.8, 4.9, 4.13 and section 3's crush lines point to 2.6, 1.4, 2.13 and 2.17 instead of repeating them, short answers share their heading's line, sections 6 to 8 take one line each, long lists and the assumptions run in two columns, the approval lines sit in a 2 x 2 grid. Pushkar prints on 2 A4 pages in English and in Hindi. The police letter still finds the recommendation in section 9.
