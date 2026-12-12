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

- [ ] ai/results.md has both rates and the method in plain words

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
