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

- [ ] adapted dataset id and quality scores in DECISIONS.md

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 04:45: languages cut to Hindi only (DECISIONS 00:10 overrides the task's mr, gu, ta, bn). C05c's 1,291 training rows are uploaded (free) as dataset `eb1349e9-2931-4934-ab49-42676ea3f693` (`ai/data/adapt_job.json`), status awaiting_input. Estimates (free, about 27 min each): English only 17 credits; Hindi copy of 30% of rows 17; 50% 20; every row 26. Nothing launched: waiting for Jaiv to pick one.
- Next step after Jaiv approves: `ai/.venv/bin/python ai/adapt_rows.py --launch --hindi-share <his pick>`, then `ai/.venv/bin/python ai/adapt_rows.py --download` (waits, keeps only rows whose fix is unchanged, reads the quality scores). Write the dataset id and scores in DECISIONS, then C07.
- Sat 09:09: Jaiv chose the best option, credits no object: launched with a Hindi copy of every row, 26 credits, run `dataset-b8647d9d-8bd5-4583-ac6b-4f5589fe7b91-1797046792895` (about 27 min). `adapt_rows.py --download` is running on Jaiv's MacBook. If it stops, run it again: it waits for the run, downloads, drops rows whose fix changed and reads the quality scores.

## Result
