# D03 Back-test: would it have flagged a real crush?

- Lane: D (any lane if no D agent is running)
- Depends on: A21, A22
- Files: src/shared/backtest.ts (new), src/shared/backtest.test.ts (new), src/demos/demos.ts (one card), docs/backtest.md (new)
- Owner: Jaiv (lane C agent, MacBook; lane D is free, DECISIONS 00:10)
- Started: Sat 12 Dec 09:33 IST

## Goal

The strongest answer to "who checked it?": rebuild one documented crowd crush from public reports, run it, and show whether MelaSafe flags the place and the time where it happened, and which on-the-day fix would have cut the risk.

## Interfaces

- Pick ONE: the Elphinstone Road station footbridge, Mumbai (29 Sep 2017), or New Delhi railway station (15 Feb 2025). Pick the one whose public reports give the clearest widths, crowd numbers and timing. Write the choice and why in DECISIONS.md.
- `docs/backtest.md`: every input with its source (report, news article, OpenStreetMap), and every assumption marked as one. Label it "approximate reconstruction from public reports".
- Card on /demos and the /validation page: where and when the model reaches crush density, compared with the reported place and time; and the best on-the-day fix (A23) with its range (A22).
- Tone: factual and respectful. No victims' details, no blame, no claim that we would have prevented it. If the model does NOT flag the place, say so honestly; that is still a result.

## Done when

- [ ] the back-test layout and scenario run as a demo card
- [ ] docs/backtest.md lists sources for every input
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
