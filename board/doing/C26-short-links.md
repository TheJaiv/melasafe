# C26 Short links: a small QR code and a short link, api/short.py

- Lane: C (client in lane B's files, at Aditya's request)
- Depends on: nothing. Jaiv's H11 (the Upstash store) for the live site.
- Files: api/short.py, ai/advisor/kvstore.py (the store moved out of api/alert.py), ai/test_short.py, src/app/shortLink.ts, src/app/useShortLink.ts, vercel.json, vite.config.ts
- Owner: Aditya's Mac
- Started: Sat 19 Dec 09:45 IST

## Why

A visitor link (800 to 1,800 characters) makes a QR code about 100 squares wide: hard to scan from a poster across a room, and volunteer cards at 34 mm are at the limit. The plan link is the same. A short link keeps the same text on the server and puts an 11-character id in the link, so the QR code is about 30 squares wide.

## What it does

- `POST /api/short {"code"}` returns `{"id"}`. The id is the first 8 bytes of SHA-256 of the code, so the same plan has the same id, a second post only renews the expiry, and nobody can overwrite another's link. Only a real MelaSafe payload is kept (it must inflate to a visitor payload or a plan); 60 new links per IP per hour; kept 400 days.
- `GET /api/short?i=<id>` returns `{"code"}` with a long cache header (the answer for an id never changes), or 404.
- The browser makes the long link at once and swaps in the short one after 1.2 s of stillness (`useShortLink`), so no screen waits on the store. On any failure (503 store off, 429, 502, offline, a plan over 120,000 characters) the long link stays, and a failure pauses new tries for 3 minutes.
- The visitor page (`/go#s=<id>`) and the plan page (`/plan#s=<id>`, `&day` for volunteer cards) fetch the text by id, then decode as before. Old long links work as before.
- The private sending link (`&k=`) is never shortened. 

## Done when

- [x] Python tests: valid and invalid codes (not base64url, not deflate, not JSON, wrong shape, cut short, inflate bomb), same id for the same code, expiry and renewal, tampered store values not served, limit, 503 without the store (no `ALERT_SECRET` needed), 502, token never in answers or logs
- [x] vitest: link shapes, caching, every failure keeps the long link, the pause, hash parsing, `&day`
- [x] Checked locally with the real server: a Pushkar plan link 1,379 characters becomes 51; the QR code goes from 133 to 37 squares; the plan comes back equal
- [x] `npm run check` passes
- [ ] on live (needs H11): a poster QR opens `/go#s=<id>` on a phone; a volunteer card QR opens the volunteers list; with the store off the long links still work

## Handoff

Sat 19 Dec 10:00. Built and tested locally, committed, **not pushed**. On live the store is not connected yet (`/api/alert` answers 503 "live alerts are off"), so until H11 is done the app keeps the long links and nothing changes for users.

- A big plan that was cut to fit 1,800 characters (visitorPayload.ts `fitted`) is still cut, even when a short link would carry all of it. Next step if wanted: build the full payload, try to shorten it, and use the cut one only if that fails.
- Check on live after H11: make a visitor link on the Share page, scan the QR, open it in a private tab.
