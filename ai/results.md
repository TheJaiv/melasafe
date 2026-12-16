# Proof number: does the advisor's fix make the venue safer?

Held-out venues: 126 (10% of the invented events, never used in training). Each venue is run on 5 random crowds (seeds): its own seed, which the full search optimised for, and 4 more, so 630 runs per advisor.

## Method, in plain words

For each held-out venue, each advisor proposes one change. We apply it to the layout, run the crowd and traffic simulator again on the current engine, and compare the risk score with the score before (lower is safer). A change **works** if the score drops, and **clearly works** if it drops by 5% or more, the bar a training row had to pass. A model's change is matched to the simulator's own candidate of the same kind and on the same gate, road or wall, so a model is judged on what it chose, not on guessing coordinates; a change with no such candidate is **not valid** and counts as not working.


**Works** is the share of all 630 runs where the score drops. The 95% interval comes from resampling the venues (2000 times), so it shows how much the number could move with other venues like these. **On one seed** is the lowest and highest share over the 5 seeds taken one at a time.

| Advisor | Valid | Works (95% interval) | On one seed | Clearly works (5%+) | Average score change |
| --- | --- | --- | --- | --- | --- |
| Full search (the simulator tries every change; the ceiling) | 100% | 95% (93 to 97%) | 92 to 100% | 90% | -33% |
| Rule: "widen the narrowest gate" | 100% | 58% (51 to 65%) | 54 to 62% | 35% | -11% |
| Baseline: "always widen a gate" (the one nearest the busiest spot) | 100% | 77% (71 to 83%) | 75 to 79% | 58% | -21% |
| gemma-4-31b-it (hosted on Adaption, not trained by us) | 98% | 56% (49 to 63%) | 55 to 58% | 31% | -9% |
| Qwen3.5-4B, untrained (run on a laptop) | 66% | 27% (20 to 33%) | 23 to 29% | 8% | -0% |
| **Our model:** Qwen3.5-4B trained on the simulator's rows (C07, run on a laptop) | 100% | 84% (78 to 89%) | 81 to 87% | 67% | -25% |

## Works, by the kind of change the full search found best

Over all 5 seeds.

| Best kind (venues) | full-search | widen-narrowest | widen-busiest | gemma-4-31b-it | qwen3.5-4b-base | qwen3.5-4b-melasafe |
| --- | --- | --- | --- | --- | --- | --- |
| widen-gate (67) | 100% | 60% | 91% | 54% | 25% | 95% |
| one-way-road (22) | 96% | 43% | 43% | 54% | 27% | 71% |
| add-exit (15) | 91% | 67% | 72% | 60% | 27% | 73% |
| split-entry-exit (12) | 98% | 70% | 90% | 82% | 47% | 87% |
| move-parking (6) | 63% | 37% | 40% | 53% | 17% | 33% |
| move-dropoff (3) | 67% | 53% | 73% | 27% | 7% | 60% |
| close-lane (1) | 80% | 80% | 80% | 0% | 0% | 80% |

## Against "always widen a gate", venue by venue

A venue counts for one side when that advisor works on more of its 5 seeds than the other.

| Advisor | Works where the baseline does not | Baseline works where it does not | Sign test p (two-sided) | First choice is the full search's best change |
| --- | --- | --- | --- | --- |
| gemma-4-31b-it (hosted on Adaption, not trained by us) | 17 | 44 | 0.00 | 22% |
| Qwen3.5-4B, untrained (run on a laptop) | 10 | 88 | 0.00 | 3% |
| Our model: Qwen3.5-4B trained on the simulator's rows (C07, run on a laptop) | 26 | 14 | 0.08 | 52% |

A p above 0.05 means the difference from the baseline could be chance on 126 venues.

## AutoScientist's own measure

AutoScientist run `588c2dca-4a9b-46bb-a63e-f1bdd88bad0b` (Qwen/Qwen3.5-4B, 3 iterations) reports a best win rate of 0.497 against the untrained model (its target was 0.7): its own judge, comparing whole answers. The table above is the stricter test: does the change make the venue safer in the simulator.

Demo picks: made on 2026-12-16 with the same adapter, shown on /demos (scripts/trained-picks/run.sh, task C20).

## Three example venues

On each venue's own seed.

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
