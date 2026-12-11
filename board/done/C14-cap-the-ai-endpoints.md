# C14 Cap the AI endpoints (urgent)

- Lane: C (AI)
- Depends on: none
- Files: api/advise.py, api/sketch.py, ai/advisor/limits.py (new), ai/test_limits.py (new)
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 23:58 IST

## Goal

`/api/advise` and `/api/sketch` are public and unauthenticated, and every call can spend the team's Adaption credits until Demo Day (20 Dec). Cap them before anything else.

## Interfaces

- Kill switch: env `AI_ENABLED` (default on). When it is `0`, both endpoints answer with the template plan (advise) or a clear "reading plans is paused" error (sketch), without calling Adaption.
- Limits in code: per client IP (from `x-forwarded-for`) 20 advise and 5 sketch calls per hour, and a per-instance total of 300 per hour; over the limit, advise returns the template plan with `model: "template (limit reached)"` and sketch returns HTTP 429 with a plain message. Cache identical advise request bodies for 10 minutes (hash of the body).
- In-memory limits reset when Vercel starts a new instance, so also write the steps for a Vercel Firewall rate-limit rule on `/api/*` in `board/HUMANS.md` (H09) for a human to apply, if the Hobby plan offers it.
- Never log request bodies or keys.

## Done when

- [x] tests: the 21st advise call from one IP in an hour gets the template; `AI_ENABLED=0` makes no Adaption call; a repeated body is served from cache (`ai/test_limits.py`, 10 tests, sketch's 6th call is a 429 too)
- [x] live check: two calls work, and the response says which model answered (first `adaption:gemma-4-31b-it` in 5.9 s, the same body again from the cache in 0.6 s)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 00:01: done. `ai/advisor/limits.py`: `ai_enabled()`, `client_ip()` (first x-forwarded-for), `Limiter` (sliding hour, per IP and per instance), `TTLCache`. Advise: cache first (identical body, 10 min, only real model answers are cached), then `AI_ENABLED=0` gives the template with `model: "template (AI paused)"`, then over the limit gives `model: "template (limit reached)"`. Sketch: 503 "paused" when off, 429 over 5 per IP per hour.
- For lane B: the app can show those two model strings as they are; `modelLabel` passes unknown strings through.
- H09 in board/HUMANS.md has the Vercel Firewall steps (Hobby allows one rate-limit rule, IP key, window up to 10 min). Not applied yet: that needs a human in the Vercel dashboard.

## Result

/api/advise and /api/sketch are capped: kill switch, per-IP and per-instance hourly limits, and a 10-minute advise cache; live and tested.
