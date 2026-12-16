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

- [x] results.md and the README show the 5-seed numbers with intervals
- [x] every number in the README matches the code or results.md
- [x] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Handoff

- Wed 16 Dec 14:00 (Jaiv's lane C agent, MacBook).
- **5 seeds:** `ai/eval_fixes.py --seeds 5` (now the default) runs every saved answer and rule on each venue's own seed and the 4 next ones (630 runs per advisor; about 12 minutes on the M5), then writes ai/results.md: "works" over all runs, a 95% bootstrap interval over venues (2,000 resamples, fixed seed), and the lowest and highest one-seed share. The sign test against "always widen a gate" now compares, venue by venue, on how many of the 5 seeds each works. No credits: only saved answers. Old one-seed test: `--seeds 1`. Work files `ai/data/eval_in_seed*.jsonl` and `eval_out_seed*.jsonl` are gitignored.
- **New numbers (current engine):** our model 84% (78 to 89%), one seed 81 to 87%; always widen a gate 77% (71 to 83%); full search 95% (93 to 97%), so it is not 100% on other crowds; widen the narrowest 58%; gemma 56%; untrained Qwen 27%. Sign test p = 0.08 (was 0.2): still could be chance.
- **README:** architecture picture (mermaid), "where to look in the code", measured run times (live, Chrome, M5 10 cores: verdict 10 s, safe limit 33 s, Make it safer about 1.5 min; Node fast run Pushkar 19 s, example temple 2 s; model 35 s a demo), job ids for Invent, Adaptive Data and AutoScientist, the 5-seed table, the trained model as a fast first guess checked with one run, test counts (650 Vitest, 100 Python), "about 20 seconds" fixed.
- Checked: the README's demo numbers against `npx tsx scripts/demo-numbers.ts` on the current engine (Pushkar 1,700 and 98.8 min, Kashi 2,600 to 2,900); data counts against ai/data (999 events, 2,497 venues, 1,291 and 126 rows, 2,582 adapted, 2,154 pairs); paths in the code table exist. The README renders on GitHub, mermaid included. Live (from 2d2d3b1): front page and /demos at 1366 and 390 px, no sideways scroll, no console errors.
- Not done here: docs/deck.md, docs/video-script.md (lane D) and B43's row text still say 81% and p = 0.2; DECISIONS 14:00 gives D08 and B43 the new numbers.

## Result

The proof number is now on 5 random crowds per venue with intervals (our model 84%, 78 to 89%; widen a gate 77%; full search 95%; p = 0.08), and the README has an architecture picture, a code map, measured run times and the Adaption job ids. On live from 2d2d3b1.
