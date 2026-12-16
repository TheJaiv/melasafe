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

- [ ] Python tests: right and wrong key, made-up and malformed event ids (no store call), bad alert ids, both rate limits, expiry, 503 without env, the cache header
- [ ] on live (after H11): create, send, then GET shows the alert within 13 s; a wrong key gets 403
- [ ] the H09 firewall rule (if set) does not block `/api/alert` (it must match only `/api/advise` and `/api/sketch`)
- [ ] `npm run check` passes

## Handoff

