# C08 Proof number: fix success rate

- Lane: C (AI, Adaption, status)
- Depends on: C07
- Files: ai/eval_fixes.py, ai/results.md
- Owner:
- Started:

## Goal

Show that our advisor's fixes really make venues safer.

## Interfaces

- Produces: For each held-out row: ask the base model and our model for a fix (same prompt), apply it with the batch runner, and count how often the score drops. Write both rates, the AutoScientist win rate, and 3 example rows to `ai/results.md` for the deck.

## Done when

- [ ] ai/results.md has both rates and the method in plain words

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
