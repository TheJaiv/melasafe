# C23 Spend cap across instances and Python tests in the deploy check

- Lane: C
- Depends on: nothing
- Files: ai/advisor/limits.py, api/*.py, .github/workflows/deploy-live.yml
- Wanted on live by: Sat 19 Dec (before Demo Day)
- Priority: see the semi-final order in DECISIONS.md
- Owner:
- Started:

- The rate limiter is per-instance memory (limits.py:35-58), so it does not cap total spend. Add a daily cap that holds across instances (Vercel KV or Edge Config if free; otherwise say so and keep per-instance).
- limits.py:10 points to board/HUMANS.md for the firewall rule; confirm the rule exists on Vercel.
- Cap prompt length (bodies up to 2 MB are accepted today).
- Run ai/test_*.py in deploy-live.yml next to `npm run check`.

## Done when

- [ ] a test for the length cap
- [ ] deploy-live runs the Python tests
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors
