# C16 Stale tab after a deploy; back-test screens; "Better, still not safe"

- Lane: C, before the Sat 18:00 freeze
- Depends on: nothing
- Files: vercel.json, src/sim/runInWorker.ts and the other *InWorker wrappers (error path), src/app/useSimulation.ts (message), src/demos/demos.ts (a back-test flag), src/App.tsx and src/app/EventPlanPanel.tsx (hide guest message and slots, add the box), the component that shows "Safer", tests
- Owner: Jaiv (lane C agent)
- Started: Sat 16:11

## Goal

From the fourth review:
- When a deploy lands while a tab is open, the old worker files come back as the HTML page (vercel.json rewrites everything except /api to index.html). The safe limit then stays on "Working it out…" forever.
- The Chinnaswamy card shows a WhatsApp guest message for a disaster reconstruction, and the plan names only Gate 1.
- "Safer" appears on a fix that still leaves 40 minutes of crush risk and a peak of 8 or more.

## Interfaces

- vercel.json: the rewrite leaves `/assets/` out, so a missing old file is a 404. Any worker error shows "MelaSafe was updated. Reload the page." with a Reload button, never an endless "Working it out…".
- A `backtest: true` flag on the back-test demos. On those: no guest message, no arrival slots, no WhatsApp share. Add a three-line "Reported vs model" box from `elphinstoneResults` and `chinnaswamyBacktest` (Chinnaswamy: deaths at Gates 1, 6, 7 and 17 to 21; the model flags Gates 1, 2, 7, 17 and 21 and misses 6; "it flags 8 of 14 gates, so some hits are by chance").
- A fix that lowers the score but still has crush minutes above 0 is labelled "Better, still not safe", never "Safer". Update the Make it safer intro so it names the operational fixes too (stagger arrivals, meter entry, holding area).

## Done when

- [x] an old tab after a deploy shows the reload message (test by renaming a worker file in a local build)
- [x] back-test cards show the box and no guest message
- [x] the label is right on Pushkar's pen fix
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- 16:20 Part 1 done and pushed (1921d9a): vercel.json leaves /assets/ out of the rewrite; every worker wrapper rejects with `UPDATED_MESSAGE` (`src/sim/workerError.ts`) on the Worker's error event; `useEventPlan` returns `stopped` instead of swallowing the safe-limit error; `src/app/Stopped.tsx` shows the message with a Reload button (plan card, run panel, Fix it). Checked in a local build with the safe-limit and run worker files renamed (a small server that 404s missing /assets/ like Vercel).
- 16:30 Parts 2 and 3 done. Checked on the dev server: Elphinstone and Chinnaswamy show the box with no guest message, WhatsApp or slots; Pushkar's pen fix reads "Better, still not safe … but 40 min at crush risk remain". `npm run check`: 510 tests pass.

## Result

A stale tab says "MelaSafe was updated. Reload the page." with a Reload button (checked with renamed worker files in a local build); back-test cards show a three-line "Reported vs model" box and no guest message, WhatsApp share or slots; a fix that still leaves a minute or more at crush risk is "Better, still not safe" (Pushkar's pen: 40 min remain).
