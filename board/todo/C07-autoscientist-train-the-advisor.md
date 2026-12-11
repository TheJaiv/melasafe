# C07 AutoScientist: train the advisor

- Lane: C (AI, Adaption, status)
- Depends on: C06
- Files: ai/train.py
- Owner:
- Started:

## Goal

Train our own small advisor model with Adaption AutoScientist.

## Interfaces

- Produces: `autoscientist.create` with the adapted dataset, `training_method="instruction"`, model `Qwen/Qwen3.5-0.8B` (or `meta-llama/Llama-3.2-3B-Instruct` if rows allow). Estimate first, then launch as early as possible (target: Saturday morning). Poll and record `best_win_rate`. Download the best checkpoint (keep it out of git).

## Done when

- [ ] run id and best_win_rate in DECISIONS.md
- [ ] checkpoint downloaded

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
