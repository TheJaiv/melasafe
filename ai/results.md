# Proof number: does the advisor's fix make the venue safer?

Held-out venues: 126 (10% of the invented events, never used in training).

## Method, in plain words

For each held-out venue, each advisor proposes one change. We apply it to the layout, run the crowd and traffic simulator again on the current engine, and compare the risk score with the score before (lower is safer). A change **works** if the score drops, and **clearly works** if it drops by 5% or more, the bar a training row had to pass. A model's change is matched to the simulator's own candidate of the same kind and on the same gate, road or wall, so a model is judged on what it chose, not on guessing coordinates; a change with no such candidate is **not valid** and counts as not working.

| Advisor | Valid | Works | Clearly works (5%+) | Average score change |
| --- | --- | --- | --- | --- |
| Full search (the simulator tries every change; the ceiling) | 100% | 100% | 100% | -35% |
| Rule: "widen the narrowest gate" | 100% | 62% | 37% | -12% |
| Baseline: "always widen a gate" (the one nearest the busiest spot) | 100% | 75% | 59% | -21% |
| gemma-4-31b-it (hosted on Adaption, not trained by us) | 98% | 58% | 35% | -10% |
| Qwen3.5-4B, untrained (run on a laptop) | 66% | 27% | 9% | -0% |
| **Our model:** Qwen3.5-4B trained on the simulator's rows (C07, run on a laptop) | 100% | 81% | 66% | -24% |

## Works, by the kind of change the full search found best

| Best kind (venues) | full-search | widen-narrowest | widen-busiest | gemma-4-31b-it | qwen3.5-4b-base | qwen3.5-4b-melasafe |
| --- | --- | --- | --- | --- | --- | --- |
| widen-gate (67) | 100% | 63% | 88% | 54% | 25% | 96% |
| one-way-road (22) | 100% | 45% | 32% | 55% | 27% | 64% |
| add-exit (15) | 100% | 80% | 73% | 67% | 27% | 67% |
| split-entry-exit (12) | 100% | 75% | 92% | 83% | 50% | 75% |
| move-parking (6) | 100% | 50% | 50% | 67% | 17% | 50% |
| move-dropoff (3) | 100% | 67% | 67% | 33% | 0% | 67% |
| close-lane (1) | 100% | 0% | 100% | 0% | 0% | 0% |

## Against "always widen a gate", venue by venue

| Advisor | Works where the baseline does not | Baseline works where it does not | Sign test p (two-sided) | First choice is the full search's best change |
| --- | --- | --- | --- | --- |
| gemma-4-31b-it (hosted on Adaption, not trained by us) | 12 | 33 | 0.00 | 22% |
| Qwen3.5-4B, untrained (run on a laptop) | 8 | 68 | 0.00 | 3% |
| Our model: Qwen3.5-4B trained on the simulator's rows (C07, run on a laptop) | 19 | 11 | 0.20 | 52% |

A p above 0.05 means the difference from the baseline could be chance on 126 venues.

## AutoScientist's own measure

AutoScientist run `588c2dca-4a9b-46bb-a63e-f1bdd88bad0b` (Qwen/Qwen3.5-4B, 3 iterations) reports a best win rate of 0.497 against the untrained model (its target was 0.7): its own judge, comparing whole answers. The table above is the stricter test: does the change make the venue safer in the simulator.

Demo picks: made on 2026-12-16 with the same adapter, shown on /demos (scripts/trained-picks/run.sh, task C20).

## Three example venues

**evt-0012-v1** (ours works, gemma does not; the full search's best change is move-dropoff):
- Full search (the simulator tries every change; the ceiling): Move the Drop-off 50 m west along Main Road, score -6%
- Our model: Qwen3.5-4B trained on the simulator's rows (C07, run on a laptop): Widen the Gate 2 from 4 m to 16 m, score -4%
- gemma-4-31b-it (hosted on Adaption, not trained by us): no valid change, score +0%
- Baseline: "always widen a gate" (the one nearest the busiest spot): Widen the Gate 2 from 4 m to 8 m, score -5%

**evt-0062-v1** (best change is not a wider gate; the full search's best change is split-entry-exit):
- Full search (the simulator tries every change; the ceiling): Make the Gate 1 entry only, and add a separate exit gate 12 m beside it, score -11%
- Our model: Qwen3.5-4B trained on the simulator's rows (C07, run on a laptop): Widen the Gate 1 from 10 m to 20 m, score -8%
- gemma-4-31b-it (hosted on Adaption, not trained by us): Make the Gate 1 entry only, and add a separate exit gate 12 m beside it, score -11%
- Baseline: "always widen a gate" (the one nearest the busiest spot): Widen the Gate 1 from 10 m to 20 m, score -8%

**evt-0089-v2** (ours does not help; the full search's best change is add-exit):
- Full search (the simulator tries every change; the ceiling): Add an exit gate on the west wall, score -27%
- Our model: Qwen3.5-4B trained on the simulator's rows (C07, run on a laptop): Move the Parking 2 40 m further from the Gate 1, score +19%
- gemma-4-31b-it (hosted on Adaption, not trained by us): Make the Gate 1 entry only, and add a separate exit gate 8 m beside it, score -0%
- Baseline: "always widen a gate" (the one nearest the busiest spot): Widen the Gate 2 from 6 m to 12 m, score +4%


## Caveat

Widening a gate is the best change in 65% of the training rows, because the model's gates let fewer people through per metre than lab measurements do (26 to 46% fewer, see /validation). So "always widen a gate" is a strong baseline here, and an advisor has learned something only if it beats it, especially on the venues where the best change is not a wider gate.
