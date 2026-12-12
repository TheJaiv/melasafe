# C08 Proof number: fix success rate

- Lane: C (AI, Adaption, status)
- Depends on: C07
- Files: ai/eval_fixes.py, ai/results.md
- Owner: Jaiv (lane C agent, MacBook)
- Started: Sat 12 Dec 11:25 IST

## Goal

Show that our advisor's fixes really make venues safer.

## Interfaces

- Produces: for each held-out row, get a fix from each of these, apply it with the batch runner, and count how often the score drops:
  - the base model and our trained model (same prompt);
  - gemma-4-31b-it (hosted);
  - the rule "widen the narrowest gate";
  - the baseline "always widen a gate" (65% of the training rows' best fix is widen-gate, so a model must beat this to have learned anything);
  - the full search, as the ceiling.
- Report every rate overall and per fix kind, plus the AutoScientist win rate and 3 example rows, in `ai/results.md` for the deck. Say plainly that widen-gate is over-represented because the model's gates pass less than lab data (A24).

## Done when

- [x] ai/results.md has both rates and the method in plain words

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 11:44: rules, full search and gemma are scored (C08a and the gemma row). Running now on Jaiv's MacBook, in the background: Qwen3.5-4B untrained, then with our C07 adapter merged in, on the 126 held-out prompts (`ai/answer_local.py`, mlx-lm in a separate venv in the session scratchpad: `uv venv --python 3.12 <venv> && VIRTUAL_ENV=<venv> uv pip install mlx-lm`). About 26 s a prompt for the base model. Answers go to `ai/data/answers_qwen3.5-4b-base.jsonl` and `answers_qwen3.5-4b-melasafe.jsonl`; a stopped run resumes where it left off.
- Next: `ai/.venv/bin/python ai/eval_fixes.py` scores every answers file and rewrites `ai/results.md` (with the win rate and 3 example venues); then the DECISIONS line and done.
- Gotchas: the base weights (9.3 GB) are in `~/.cache/huggingface`; the adapter is PEFT format, merged by `--peft` (128 layers, scale 2.0). The fix is read from cut-off answers too (`fix_object`), so every model is judged on its fix alone.
- Sat 11:58: both versions of the Adaption slide are in `docs/deck.md` section 9 (DECISIONS 11:50): A if our model beats 75%, B if not; both lead with the pipeline and the C06 finding. When C08 lands, put X (and Y, only if a top-3 run is done) in the chosen version. Candidates per held-out venue, for "runs saved": median 15, mean 16.2 (so "about 16", not "about 20").
- Sat 14:36: all six advisors scored on the 126 held-out venues (current engine). Works / clearly works: full search 100/100%, **our model 81/66%** (valid 100%, average score change -24%), always widen a gate 75/59%, widen the narrowest gate 62/37%, gemma-4-31b-it 58/35%, untrained Qwen3.5-4B 27/9%. Against the baseline venue by venue: ours 19 better, 11 worse, sign test p = 0.20 (not significant); gemma and the untrained model are significantly worse (p < 0.01). Ours picks the full search's exact best change first in 52% (gemma 22%). Per kind: ours 96% on widen-gate venues and 64% on one-way-road ones (rule: 88%, 32%), but 75% on split-entry-exit ones (rule: 92%). Deck section 9 version A filled in. The top-3 "runs saved" line was not measured (the model gives one answer).

## Result

Done Sat 14:36. Proof number: our trained Qwen3.5-4B's fix lowers the risk in 81% of 126 held-out venues (untrained: 27%, gemma-4-31b-it: 58%, the rule 'always widen a gate': 75%, full search: 100%); the gap to the rule is not significant (p = 0.2). `ai/results.md`, deck section 9 version A.
