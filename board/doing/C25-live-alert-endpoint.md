# C25 Live alerts: a tiny key-checked endpoint, api/alert.py

- Lane: C
- Depends on: nothing. Jaiv's H11 (store and secret in Vercel) for the live site.
- Files: api/alert.py (new), ai/test_alert.py (new), vercel.json (the function entry), vite.config.ts (dev-only proxy for /api/alert)
- Wanted on live by: Thu 17 Dec, 11 AM IST (B53 and D10 build on it). If it is not live by 1 PM, the team ships WhatsApp only and keeps this for Demo Day.
- Design: docs/superpowers/specs/2026-12-16-crowd-alerts-design.md, section "Live channel" (it decides the API; updated after a builder check)
- Owner: Jaiv's MacBook (lane C agent)
- Started: Wed 16 Dec 18:35 IST

## Why

Open visitor pages must show the organiser's alert within about 13 seconds, and only the organiser may send one. The server keeps only an event id, the current alert id and its time: no plan, no text, no personal data.

## Steps

1. `POST /api/alert {"op":"create"}` returns `{event, key}`: event = 16 base64url characters, 8 random bytes plus a 4-byte tag cut from HMAC-SHA256(ALERT_SECRET, "ev:" + random), so made-up ids are rejected before the store; key = HMAC-SHA256(ALERT_SECRET, "key:" + event), base64url. Stores nothing.
2. Every request checks `event` against `^[A-Za-z0-9_-]{16}$` and its tag before the store. Never put an unchecked value into an Upstash REST path.
3. `POST /api/alert {"op":"send", event, key, alert}`: constant-time key check; alert matches `^[a-z0-9-]{1,24}$`; store `{alert, sentAt: server time}` for 48 h. One send per event per 5 s; 30 creates per IP per hour.
4. `GET /api/alert?e=<event>` returns `{alert, sentAt}` or `{alert:null}` with `Cache-Control: public, s-maxage=3` (no stale-while-revalidate), plus a 3-second in-memory answer per event in each instance, so cache-busting query strings reach the store at most once every 3 s.
5. Upstash Redis over its REST API with urllib (no new dependency), env names as the Vercel integration sets them. Without them: 503 `{"error":"live alerts are off"}`. Local: `python api/alert.py` on 127.0.0.1 with an in-memory dict when the store env is missing, and a dev-only proxy for `/api/alert` in vite.config.ts.
6. Never print, log or commit the secret, the store token or a key.

## Done when

- [x] Python tests: right and wrong key, made-up and malformed event ids (no store call), bad alert ids, both rate limits, expiry, 503 without env, the cache header
- [ ] on live (after H11): create, send, then GET shows the alert within 13 s; a wrong key gets 403
- [ ] the H09 firewall rule (if set) does not block `/api/alert` (it must match only `/api/advise` and `/api/sketch`)
- [x] `npm run check` passes

## Handoff

Wed 16 Dec 18:55 (lane C, Jaiv's MacBook). **Built and tested locally; waiting on Jaiv's H11 for the live check.**

- Done: `api/alert.py` (create, send, read as the design says), `ai/test_alert.py` (57 tests, no network: MemoryStore counts store calls, UpstashStore runs with a fake opener), the `api/alert.py` entry in vercel.json (maxDuration 10), and the dev proxy for `/api/alert` to 127.0.0.1:8789 in vite.config.ts. DECISIONS [C, 18:55] gives the shapes and errors to A44, B53 and D10.
- Run locally: `ai/.venv/bin/python api/alert.py` (in-memory store, a random secret for that run), then `npm run dev`. Checked through the dev proxy from a page: create 200, read `{alert:null}` with `public, s-maxage=3`, wrong key 403, send 200 with the server's time, a second send within 5 s 429 with `Retry-After: 5`, a made-up event 400, a bad alert id 400. The server log shows only `alert: <op> <status>`.
- Python tests: `ai/.venv/bin/python -m pytest ai/test_alert.py` (all of `ai/`: 157 passed, 2 skipped). Not in CI until C23.
- Choices the design left open:
  - `sentAt` is epoch milliseconds.
  - `clear` is stored like a card.
  - The 5-second send gap is kept in the store (`SET alert-gap:<event> 1 PX 5000 NX`), so it holds across Vercel instances. The 30 creates per IP per hour is in memory per instance, like C14; create stores nothing, so that is enough.
  - Store errors give 502.
  - `ALERT_SECRET` must be at least 16 characters, or alerts stay off.
  - Every Upstash command goes in the POST body as a JSON array to the store's base URL, so no value is ever in a URL path.
- On live at 19:01 (f36de26): `GET /api/alert?e=AAAAAAAAAAAAAAAA` and `POST {"op":"create"}` both answer 503 `{"error": "live alerts are off"}`, so the function deploys and stays off until H11.
- Next step: after H11, on the live site run create, send, then GET until the alert shows (within 13 s), and send with a wrong key (403). Do it from a browser console on the live site; never print the key. Before H11 the live site should answer `GET /api/alert?e=AAAAAAAAAAAAAAAA` with 503 `{"error":"live alerts are off"}`; that shows the function deploys.
- Gotchas:
  - Changing `ALERT_SECRET` after launch turns away every event made before.
  - The H09 Firewall rule must not match `/api/alert` (H11 step 3).
  - Locally, restarting `api/alert.py` makes earlier events unknown (400), because the secret is new each run unless `.env` has `ALERT_SECRET`.

