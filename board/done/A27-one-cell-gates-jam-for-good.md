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

- [x] test: 200 people leave a room by a 0.8 m and a 1.0 m opening within a time A24's flow numbers predict, and `crowd.stuck` counts anyone who truly cannot move (`src/sim/gates.test.ts`: out in under 300 s, stuck 0; 200 in by a 1 m gate; 50 walled out all counted as stuck)
- [x] A24's bottleneck numbers re-run after the fix (`public/validation.json`, 1 person/s at 0.8 and 1.0 m; `RECORDED` now guards those widths too)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 00:17: done. How it was found: froze a 1 m exit run at 60 s and dumped the cells round the gate. The cell before the gate held its 8 (the limit), every one of them pressed against its top or bottom edge (y 4.00 to 4.02 or 4.98 to 5.00), and none moved in 4 more steps. Each step is the downhill direction turned by a personal fan-out angle; at the edge that turn crosses into the cell above or below, which was full, and a step into a full cell stops the person. A straight step east would have entered the empty gate.
- Fix (`moveAll` in `src/sim/crowd.ts`): when the straight step would end in a full cell the person did not pick, try the same two slides already used at walls (along x, then along y) before giving up. One change, no caps raised. All 304 tests pass, including A24's 15% guard.
- Seen while checking: an entry-only gate traps people inside once their dwell ends (counted as stuck). That is right for the model, but worth knowing for demos with one entry-only gate.
- Left for lane A: flow is about 1 person/s per 1 m grid cell, so it rises in steps with width (A24 summary).

## Result

Root cause: people in the cell before a one-cell gate, pressed against its edge and turned slightly sideways, kept pushing into the full cell beside them and stopped; the gate stayed empty. Fixed by letting them slide along the cell edge, as at walls. 1 m gates now pass about 1 person/s.
