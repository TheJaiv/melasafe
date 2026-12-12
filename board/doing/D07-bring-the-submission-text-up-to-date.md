# D07 Bring the submission text up to date (Sunday)

- Lane: C (lane D is split; lane C is free), Sunday morning, after the freeze fixes
- Depends on: C08, the Chinnaswamy card, A33, C16
- Files: README.md, docs/deck.md, docs/video-script.md, docs/backtest-chinnaswamy.md, the /status page text for C07
- Owner: Shrey (lane B session, Windows), at Shrey's request
- Started: Sat 20:56

## Goal

The fourth review found the submission text already out of date. One agent, one pass:
- README: the Adaption section still says nothing about the trained model is claimed; the demo table has no Chinnaswamy.
- The deck and video have no Chinnaswamy; the video script says deploys are hourly (they are every 30 minutes at most).
- /status shows "win rate 0.4975, target 0.7 not reached" with no context.

## Interfaces

- README and deck: the C08 table (81% against 75%, gemma 58%, untrained 27%, p = 0.2) and "the trained model runs offline, not in the app".
- Deck and video: Chinnaswamy as the second back-test, with our own caveat: "it flags 8 of 14 gates; 5 are named in reports; by chance that would happen about 30% of the time", and "it misses Gate 6".
- /status: AutoScientist's own win rate says what it is (its judge comparing with the untrained model), next to C08's number.

## Done when

- [ ] README, deck, video script and /status agree with ai/results.md and docs/backtest-chinnaswamy.md

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
