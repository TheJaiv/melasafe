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

- [ ] evaluator and baselines run on all held-out venues
- [ ] `ai/results.md` has the baseline rates and the method in plain words

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
