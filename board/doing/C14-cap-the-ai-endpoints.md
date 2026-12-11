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

- [ ] tests: the 21st advise call from one IP in an hour gets the template; `AI_ENABLED=0` makes no Adaption call; a repeated body is served from cache
- [ ] live check: two calls work, and the response says which model answered
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
