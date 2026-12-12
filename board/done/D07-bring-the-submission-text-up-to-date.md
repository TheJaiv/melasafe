# D07 Bring the submission text up to date (Sunday)

- Lane: C (lane D is split; lane C is free), Sunday morning, after the freeze fixes
- Depends on: C08, the Chinnaswamy card, A33, C16
- Files: README.md, docs/deck.md, docs/video-script.md, docs/backtest-chinnaswamy.md, the /status page text for C07
- Owner: Aditya's session (lane C)
- Started: Sat 22:40 (early: C18's card is in, and Shrey's session needs the deck text). Shrey's B36 edits the Pushkar numbers in the same files; this task leaves those numbers alone.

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

- [x] README, deck, video script and /status agree with ai/results.md and docs/backtest-chinnaswamy.md

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

Done Sat 22:33. README (trained-model table, Chinnaswamy in the demo table), docs/deck.md (Chinnaswamy on slide 5; slide 9 keeps only the version that happened), video script (Chinnaswamy block that can be cut; deploy timing), /status (C07's win rate has its context). Not done here: docs/MelaSafe-deck.pptx has the C08 numbers but no Chinnaswamy; add slide 5's block when it moves to the official template (H06). If Jaiv changes the back-test line, change it in README, deck and script.

not on live yet: 61e958c
