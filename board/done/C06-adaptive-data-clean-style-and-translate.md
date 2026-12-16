# C06 Adaptive Data: clean, style and translate

- Lane: C (AI, Adaption, status)
- Depends on: C05b
- Files: ai/adapt_rows.py
- Owner: Jaiv (lane C agent, MacBook)
- Started: Sat 12 Dec 04:41 IST

## Goal

Make the completions read as calm, simple advice, and add Hindi, Marathi, Gujarati, Tamil and Bengali.

## Interfaces

- Produces: Upload rows.jsonl, map prompt and completion columns, set brand controls (Blueprint: calm, plain words, under 120 words, keep the JSON shape and the fix unchanged), translate or localize into hi, mr, gu, ta, bn. Estimate first. Run the quality evaluation and record the dataset id and scores in DECISIONS.md.

## Done when

- [x] adapted dataset id and quality scores in DECISIONS.md

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 04:45: languages cut to Hindi only (DECISIONS 00:10 overrides the task's mr, gu, ta, bn). C05c's 1,291 training rows are uploaded (free) as dataset `eb1349e9-2931-4934-ab49-42676ea3f693` (`ai/data/adapt_job.json`), status awaiting_input. Estimates (free, about 27 min each): English only 17 credits; Hindi copy of 30% of rows 17; 50% 20; every row 26. Nothing launched: waiting for Jaiv to pick one.
- Next step after Jaiv approves: `ai/.venv/bin/python ai/adapt_rows.py --launch --hindi-share <his pick>`, then `ai/.venv/bin/python ai/adapt_rows.py --download` (waits, keeps only rows whose fix is unchanged, reads the quality scores). Write the dataset id and scores in DECISIONS, then C07.
- Sat 09:09: Jaiv chose the best option, credits no object: launched with a Hindi copy of every row, 26 credits, run `dataset-b8647d9d-8bd5-4583-ac6b-4f5589fe7b91-1797046792895` (about 27 min). `adapt_rows.py --download` is running on Jaiv's MacBook. If it stops, run it again: it waits for the run, downloads, drops rows whose fix changed and reads the quality scores.
- Sat 10:05: run finished at about 10:01, 2,582 rows (1,291 English, 1,291 Hindi copies). Adaption's quality evaluation: grade B before and after, score 7.0 to 8.5 (+21.4%, percentile 41.4). Bug found and fixed in my post-processing: it read column names that do not exist (`original_prompt`), so the "fix unchanged" check never ran and Hindi rows had empty prompts. Now `adapt_rows.py --reprocess` redoes it from the saved download. Finding: the restyle changed the fix in 1,989 of 2,582 rows (the kind in 1,509, the target in 107, the parameters in 370), despite the blueprint. Those restyled texts are dropped; each row keeps the restyled completion only if its fix is the simulator's (593 rows), else the plain English or the plain Hindi translation, whose fix is intact (1,989). So `ai/data/adapted.jsonl` has 2,582 rows, every fix simulator-checked.

## Result

Done Sat 10:05. Dataset `eb1349e9-2931-4934-ab49-42676ea3f693`, quality 7.0 to 8.5 (+21.4%). 2,582 training rows (English and Hindi) with the simulator's fixes kept; the restyle changed the fix in 77% of rows, so those restyled texts were dropped.
