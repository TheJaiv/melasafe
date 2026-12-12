# Proof number: does the advisor's fix make the venue safer?

Held-out venues: 126 (10% of the invented events, never used in training).

## Method, in plain words

For each held-out venue, each advisor proposes one change. We apply it to the layout, run the crowd and traffic simulator again on the current engine, and compare the risk score with the score before (lower is safer). A change **works** if the score drops, and **clearly works** if it drops by 5% or more, the bar a training row had to pass. A model's change is matched to the simulator's own candidate of the same kind and on the same gate, road or wall, so a model is judged on what it chose, not on guessing coordinates; a change with no such candidate is **not valid** and counts as not working.

| Advisor | Valid | Works | Clearly works (5%+) | Average score change |
| --- | --- | --- | --- | --- |
| Full search (the simulator tries every change; the ceiling) | 100% | 100% | 100% | -35% |
| Rule: "widen the narrowest gate" | 100% | 62% | 37% | -12% |
| Baseline: "always widen a gate" (the one nearest the busiest spot) | 100% | 75% | 59% | -21% |
| gemma-4-31b-it | 98% | 58% | 35% | -10% |

## Works, by the kind of change the full search found best

| Best kind (venues) | full-search | widen-narrowest | widen-busiest | gemma-4-31b-it |
| --- | --- | --- | --- | --- |
| widen-gate (67) | 100% | 63% | 88% | 54% |
| one-way-road (22) | 100% | 45% | 32% | 55% |
| add-exit (15) | 100% | 80% | 73% | 67% |
| split-entry-exit (12) | 100% | 75% | 92% | 83% |
| move-parking (6) | 100% | 50% | 50% | 67% |
| move-dropoff (3) | 100% | 67% | 67% | 33% |
| close-lane (1) | 100% | 0% | 100% | 0% |

## Caveat

Widening a gate is the best change in 65% of the training rows, because the model's gates let fewer people through per metre than lab measurements do (26 to 46% fewer, see /validation). So "always widen a gate" is a strong baseline here, and an advisor has learned something only if it beats it, especially on the venues where the best change is not a wider gate.
