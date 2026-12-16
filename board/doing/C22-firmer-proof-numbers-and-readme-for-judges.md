# C22 Firmer proof numbers, and a README a technical judge can follow

- Lane: C
- Depends on: nothing
- Files: ai/eval_fixes.ts, ai/results.md, README.md
- Wanted on live by: Thu 17 Dec, 6 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner: Jaiv (lane C agent, MacBook)
- Started: Wed 16 Dec 13:22 IST

- **More seeds, no credits:** eval_fixes.ts:48,57 scores every advisor on one seed, the same one the full search optimised, so the 100% ceiling is partly luck. Score the saved answers (ai/data/answers_*.jsonl) on 4 more seeds and give each advisor's "works" with an interval. Update ai/results.md and the README table. If the 81% moves, the new number is the number.
- **README for technical judges:** an architecture picture (browser: map, simulator in workers, results; Vercel: two Python functions; Adaption: the training loop), a "where to look in the code" table (engine, crowd, safeLimit, fixit, eval_fixes, event_texts), measured run times, and the Adaption loop with its job ids (Invent, Adaptive Data, AutoScientist run 588c2dca). Fix the stale "about 580 tests" and "about 20 seconds".
- Present the trained model as a fast first guess that the simulator checks (one run against about 75 s of search), not as better than the rule (p = 0.2).

## Done when

- [ ] results.md and the README show the 5-seed numbers with intervals
- [ ] every number in the README matches the code or results.md
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors
