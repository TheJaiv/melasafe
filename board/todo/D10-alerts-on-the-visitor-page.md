# D10 Alerts on the visitor page, and the sending page

- Lane: D
- Depends on: D09 (the page), A44 (the cards), C25 (live; build against a local `python api/alert.py` until it lands), B53's `src/app/alertText.ts` (the words)
- Files: src/visitor/ (alert block, polling, sending mode), src/app/visitorLink.ts (`visitorCode` accepts `&k=<key>` for the sending page)
- Wanted on live by: Thu 17 Dec, 3 PM IST
- Design: docs/superpowers/specs/2026-12-16-crowd-alerts-design.md, sections "Visitor side" and "Organiser side" (updated after a builder check: no alerts inside links)
- Owner:
- Started:

## Steps

1. When the payload has `live`, poll `GET /api/alert?e=<event>` every 10 s while the page is visible (stop when hidden; check at once when visible again). `clear` removes the alert. Links never carry an alert (anyone could fake one), so ignore any `&a=`. An alert id the payload does not know: "The organiser reports a crowd. Follow the volunteers."
2. The alert block on top: "ALERT from the organiser, 6:10 AM", the place, "Where are you? Not left yet / On the way / Here" (remembered on the phone), only that group's instruction, Read aloud (B44 code), Hindi and English (from `alertText.ts`).
3. "Here": the map marks the packed place and, when the card has one, shows the other way out, with "Show where I am".
4. Over 60 minutes old: "This alert is from 6:10 AM, over an hour ago. Ask a volunteer." Live line: "Live: checked 8 s ago" or "Live alerts are not connected. Check the organiser's WhatsApp message."
5. Never "live crowd" wording: the organiser says it, the app does not see it.
6. **Sending page:** `/go#v=<code>&k=<key>` shows the same page plus "Send an alert": the cards from its payload with their check line, Send and All clear. Send: a confirm, `POST /api/alert` send, then open `https://wa.me/?text=<message>` (message from `alertText.ts`, in the page's language). If the live send fails, WhatsApp still opens and the page says the live page did not update. No run, no stats: just this list. The key leaves the page only in that POST.

## Done when

- [ ] tests: a live alert shows, clear removes it, an unknown id gives the generic line, the stale line after 60 min, old links without `live` still open, `&a=` in a link is ignored
- [ ] on a phone-sized window: Send on the sending page in another window shows within 20 s; airplane mode shows "not connected" and the page still works
- [ ] Hindi and English complete; read aloud works on desktop Chrome
- [ ] checked on the live site at 390 and 1366 px, light and dark; no console errors

## Handoff

Deferred to Demo Day (Thu 17 Dec 13:20, Aditya's Mac): `/api/alert` still 503 at 13:14, so the design's WhatsApp-only fallback applies (DECISIONS 13:20). Not started.

