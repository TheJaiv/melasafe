# B53 "If it gets crowded": the event, the key, the alert words, and the cards on the On the day page

- Lane: B
- Depends on: A44 (cards), C25 (live), B52 (the visitor link on the Share page)
- Files: src/app/alertText.ts (new), src/app/planLink.ts (`live` in the payload), the On the day page, the Share page's For visitors block
- Wanted on main by: `alertText.ts` Thu 17 Dec, 11 AM IST (D10 uses it); the rest live by Thu 3 PM IST
- Design: docs/superpowers/specs/2026-12-16-crowd-alerts-design.md, sections "What people see" and "Organiser side" (updated after a builder check: sending happens on the sending page, D10; no alerts inside links)
- Owner:
- Started:

## Steps

1. `src/app/alertText.ts` first: for a card and a language (English and Hindi, B47 style), the place line, the three instruction lines, the full and clear lines, the generic line for an unknown id, and the WhatsApp message (title, place, sent time, the three lines, the visitor link with no alert in it). Push it by 11 AM so D10 can use it.
2. When the visitor link is first made, call `POST /api/alert {"op":"create"}` and put `event` as `live` in both the plan link's payload and the visitor payload, so reloads, re-runs and other devices reuse it. Keep `key` in localStorage by event. Never put the key in the plan link, the visitor link, a QR, a paper or a log.
3. On the On the day page, "If it gets crowded": the cards, read only, with their three lines and the check result (a `newCrush` card says so plainly), "Open the sending page" and "Copy my sending link (keep it private)" (`/go#v=<code>&k=<key>`). If live alerts are off (503), say so.
4. Not a control room: just this list. No free text.

## Done when

- [ ] tests: the key never appears in the plan link, the visitor link or printed papers; the event id survives a reload and a re-run; the WhatsApp text has all three groups and the link, in both languages
- [ ] on live: "Open the sending page" opens with Send buttons (after D10)
- [ ] Hindi and English
- [ ] checked on the live site at 390 and 1366 px, light and dark; no console errors

## Handoff

