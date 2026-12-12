# B24 Plan link and QR on the annexure (F1)

- Lane: B (app), after B23
- Depends on: B22
- Files: src/app/planLink.ts (new), src/app/planLink.test.ts (new), src/app/App.tsx (load from the link), src/app/Annexure.tsx, src/app/PrintPack.tsx, package.json (a small QR library if needed)
- Owner: Shrey (lane B agent)
- Started: Sat 12:40

## Goal

The organiser hands the application to the officer. Today the officer cannot open or re-run what the organiser drew: the app keeps one layout in localStorage, with no share link or export. With a link, the officer opens the same plan, sees the same verdict, and can change the crowd number and run it again.

## Interfaces

- `planLink(layout, scenario, event) => string`: put the layout, scenario and event fields in the URL hash (`/plan#p=...`), compressed (the browser's `CompressionStream('deflate-raw')` plus base64url is enough). Roads reload from the map tiles on open. The hash never reaches the server.
- Never put a background photo or map screenshot in the link (real society plans stay on the device).
- Opening the link restores the plan, runs it, and shows the same verdict.
- The annexure and print pack print the link and a QR code. A small QR library with no network calls is fine. If the link is too long for a QR, print the link only and offer "Download plan file" (.json) and "Open plan file".
- A "Copy plan link" button on the plan screen.

## Done when

- [ ] a round-trip test: planLink, then load, gives the same layout and scenario
- [ ] Pushkar's and Shanti Vihar's links open the same verdict in a fresh browser
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
