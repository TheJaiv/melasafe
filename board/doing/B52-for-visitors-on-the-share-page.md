# B52 "For visitors" on the Share page: link, QR, poster, WhatsApp text

- Lane: B
- Depends on: A43
- Files: src/app/results/ (Share page), src/app/PrintPack.tsx (the poster)
- Wanted on live by: Thu 17 Dec, 4 PM IST
- Design: docs/superpowers/specs/2026-12-16-visitor-page-design.md (read it first; it decides the scope)
- Owner: Shrey (lane B session, Windows)
- Started: Wed 16 Dec 19:10

- A "For visitors" block on the Share page, in the quick check and the Full planner: the visitor link (copy), its QR code, "Print the poster", and a WhatsApp text for visitors (title, date, when to come, the link).
- Two optional fields: helpline number, and what volunteers wear. A meeting point picker (default from A43: the post nearest the busiest way in).
- The A4 poster: event title and date, "When to come" (the busy window and the quieter times, "expected"), the ways in and parking, the meeting point, the QR code large, "Made with MelaSafe". The team's look; prints well in black and white.
- Put a small visitor QR on the printed banners too, if it fits without hurting the arrows.

## Done when

- [ ] the poster for the Pushkar demo prints on one A4 page and its QR opens the visitor page on a phone
- [x] the visitor link opens D09's page with the organiser's helpline and meeting point
- [x] checked on the live site at 390 and 1366 px, light and dark; no console errors

## Handoff

- Done: "For visitors" block on the Share page (quick check and Full planner), src/app/VisitorShare.tsx: helpline and "volunteers wear" fields, meeting point picker (A43's suggestion first: V2 for Pushkar), the visitor QR, Print the poster, Send to visitors on WhatsApp, Copy visitor link, and the message shown. Fields live in PrintPack, so they survive a visit to Papers. While a demo shows its saved result it says the link comes when the check on this device is done; back-tests and everyone-leaves runs show no block; "Could not check" shows none (visitorPayload is null).
- Words: src/app/visitorText.ts (`visitorTexts`, `visitorMessage`), English and Hindi from the papers' हिंदी switch; times as the result page says them ("5:51 to 7:30 AM"), every time "expected". Tests: src/app/visitorText.test.ts (incl. no English sentence in Hindi).
- Poster: one A4 page (printPack.css `.pp-poster`), title, place, date, When to come, Getting there, help, QR 75 mm, "A forecast ... not live. Made with MelaSafe." Black on white.
- Checked in headless Edge on the dev server (Pushkar, English and Hindi): ready about 60 to 90 s after opening (the live run), link 918 characters (QR 109 modules), poster one page in both languages, no overflow at 390, no console errors.
- Not done: the small visitor QR on banners (optional in the card; left out so the arrows stay as they are).
- Waiting on D09 (lane D, unclaimed when this was written): the link opens /go, which is D09's page. Until it exists, the QR opens the app's front page. Done-when boxes 1 and 2 need D09.
- Next: on live, check 390 and 1366, light and dark; when D09 is on live, scan the Pushkar poster with a phone.

## Result

Live Thu 17 Dec 13:33: block, QR, poster text and the visitor link (helpline and meeting point reach the page) at 390 and 1366. Left for a person: scan the printed Pushkar poster with a phone.
