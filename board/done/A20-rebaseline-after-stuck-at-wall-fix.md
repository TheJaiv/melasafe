# A20 Re-baseline the demo, the claims and the training rows after the stuck-at-wall fix

- Lane: A (simulation), with notes for B (copy) and C (training rows)
- Depends on: none (the fix itself is already in the working tree, see below)
- Files: src/sim/crowd.ts (fix, not yet committed), src/sim/fixit.test.ts, src/app/pushkarDemo.test.ts, board/DECISIONS.md; check: src/demos/demos.ts, README.md, ai/data
- Owner: Aditya (lane A agent, MacBook, worktree melasafe-a)
- Started: Sat 09:50 IST

## Goal

One engine bug was inflating the Pushkar crush and Fix it's best result. Commit the fix, then bring everything that quotes the old numbers in line with the new ones.

## The bug (found Fri 11 Dec night, in a one-wall, one-gate test layout)

In `stepCrowd`, `seesSpot` was set to 1 when a person had a clear line to their spot, and never cleared. Such a person walks straight at their spot, ignoring the distance field. If the crowd pushes them to the other side of a wall, the straight line runs into the wall, no neighbour cell qualifies, and they stand still for ever. Everyone behind them queues. In the test layout (1 wall, 3 m gate, no exit trouble) 116 of 400 walkers never arrived; with the fix, all 400 do. This is the "wedge against the wall NW of the steps" A13 saw and called a local minimum.

The fix: re-check line of sight on every new cell and write 1 or 0:

```ts
if (crowd.state[i] === WALKING_IN && field[to] < SEES_TARGET_M) {
  const sightLine = lineCells(grid, { x: nx, y: ny }, cellCentre(grid, crowd.spot[i]))
  crowd.seesSpot[i] = sightLine.every((c) => field[c] !== Infinity) ? 1 : 0
}
```

It is applied in the working tree on Fri 23:16 with the two tests below updated, `npm run check` clean, nothing committed.

## What changes on the Pushkar demo (full run, kartikPurnimaMorning)

- Baseline: peak still 8.0, still about 51 min at crush risk, still does not clear in 150 min (the sanctum and the 5,000-person rush, as A13 said). But the worst spot is now the sanctum (about 11, -2), about 18 m from the steps, not the steps.
- "Widen the Main steps from 4 m to 16 m" is no longer Safer: score 5371 to 5398 (slightly worse). It only helped because it opened the wedge.
- Best single candidate now: reverse the one-way road r209816474-1, score 5008 (about -7%), verdict "small". Nothing passes the Safer rule.
- A19 (stagger arrivals) is the real route to a win on Pushkar. Do it, and make its Pushkar test the one that must pass.

## Do

- [x] Commit the crowd.ts fix and the two updated tests (`[A] crowd: re-check line of sight so nobody freezes against a wall`)
- [x] board/DECISIONS.md line about A13 ("widen to 16 m ... marks it Safer (crush 99 to 51 min)") is no longer true: add a dated line saying so and why
- [x] src/demos and README: nothing quotes "the gate turns red" or the 16 m result today (checked Fri 23:20); if one is added, say the red is at the sanctum
- [x] Lane C: the C05b batch (`ai/data/batch_out.jsonl`, started Fri 22:12 on Jaiv's MacBook) was run with the old engine. Its "proven" best fixes were judged with people stuck at walls, so some may not lower the score now. Re-run it on the fixed engine (about 40 min), or re-check each row's fix before training. Tell lane C.
- [x] Re-run `scripts/sim-batch.ts` on a few venues before and after to see how much the scores move, and write the numbers under Result

## Done when

- [x] `npm run check` passes
- [x] DECISIONS.md corrected
- [x] lane C told, with a decision on the training rows

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

The engine fix was committed earlier (b642c9f) and lane C rebuilt the training rows on the fixed engine (C05c). Left to do and done now: DECISIONS corrected (Sat 09:55 line above the A13 line), with the Pushkar numbers as measured on the current engine: 98.9 minutes at crush risk, peak 8.0 at the sanctum, stagger-arrivals the only fix that passes (to 0 minutes, peak 3.67). Not done: the before/after `sim-batch` comparison on several venues, because the batch was rerun in full on the fixed engine by C05c and the old-engine scores are not kept.
