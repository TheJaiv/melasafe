# A27 One-cell gates jam for good (urgent)

- Lane: A (simulation); lane C takes it now (see DECISIONS.md, Sat 00:15)
- Depends on: none
- Files: src/sim/crowd.ts, src/sim/field.ts, src/sim/grid.ts, src/sim/crowd.test.ts (or a new test file)
- Owner: Jaiv (lane C agent, MacBook), per DECISIONS Sat 00:15
- Started: Sat 12 Dec 00:13 IST

## Goal

A gate one grid cell wide (0.8 or 1.0 m) freezes for good, as A24 found. A 10 x 10 m room emptying by a 1 m exit lets 16 of 184 people out in 30 s, then nobody moves for 10 minutes and `crowd.stuck` stays 0. Walking in by a 1 m entry gate: 77 of 200 get in, then the crowd freezes. Gates 1.2 m and wider work. Every venue with a narrow gate is wrong until this is fixed: lane pandals, side gates, generated venues, and so the training rows too.

## Interfaces

- Repro: `bottleneckRoom(1.0)` in `src/sim/validate.ts`, with `createCrowd` and `stepCrowd` (exit-all, 200 people).
- Find the cause before changing anything, and write it under Result. Possible causes: the per-cell cap at a one-cell gate, a rule against diagonal steps or corner cutting that blocks the only cell, or people standing in the gate cell with no free cell ahead. Fix the cause, not the symptom; do not just raise a cap.
- After the fix, a 1 m opening should pass roughly 1 to 1.5 people per second (A24 compares this with published data).

## Done when

- [ ] test: 200 people leave a room by a 0.8 m and a 1.0 m opening within a time A24's flow numbers predict, and `crowd.stuck` counts anyone who truly cannot move
- [ ] A24's bottleneck numbers re-run after the fix
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
