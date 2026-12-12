# C08a Fix evaluator and the rule baselines

- Lane: C (AI)
- Depends on: C05c
- Files: ai/eval_fixes.py, ai/eval_fixes.ts, ai/results.md
- Owner: Jaiv (lane C agent, MacBook)
- Started: Sat 12 Dec 09:58 IST

## Goal

Split from C08 so the proof number is ready the moment C07's model exists. Build the evaluator that takes a proposed fix for each held-out venue, applies it, runs the simulator and says whether the score drops; and run the sources that need no model: the full search (ceiling), "widen the narrowest gate" and "always widen a gate".

## Interfaces

- `ai/eval_fixes.ts in.jsonl out.jsonl [--shard k/n]`: each line {id, layout, scenario, proposals: [{source, fix}]} gets {id, beforeScore, results: [{source, valid, fix, score, improvement}]}. A proposed fix is matched to the simulator's own candidate of the same kind and target (closest parameters), so a model is judged on what it chose, not on exact numbers; no matching candidate means "not a valid change".
- `ai/eval_fixes.py` builds the input from `heldout.jsonl` and the C05c batch, adds any model's answers from `ai/data/answers_<source>.jsonl`, runs the evaluator in parallel, and writes the rates overall and per fix kind into `ai/results.md`.

## Done when

- [x] evaluator and baselines run on all held-out venues
- [x] `ai/results.md` has the baseline rates and the method in plain words

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 10:08: all 126 held-out venues run on the current engine (109 s on 10 cores). Works (score drops): full search 100% (average score change -35%), "always widen a gate" (nearest the busiest spot) 75% (-21%), "widen the narrowest gate" 62% (-12%). Per kind, the rules fail most where the best change is a road (one-way-road: 45% and 32%). Table in `ai/results.md`.
- For C08: put a model's answers in `ai/data/answers_<name>.jsonl` ({id, text}) and rerun `ai/eval_fixes.py`; `--ask gemma-4-31b-it` asks the hosted model first (126 calls, costs credits, so ask Jaiv). Adaption hosts no Qwen3.5-4B for inference (`models.list` has gemma, glm, qwen3.5-397b, deepseek and others), so the base and trained 4B models need the checkpoint run locally.

## Result

Done Sat 10:08. `ai/eval_fixes.py` + `ai/eval_fixes.ts` evaluate any advisor's fixes on the 126 held-out venues; baselines in `ai/results.md`: full search 100%, always widen a gate 75%, widen the narrowest gate 62%.
