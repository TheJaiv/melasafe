# B40 The crowd moves on the /check answer

- Lane: C (Jaiv's Mac; lane B's files, agreed in DECISIONS 00:50), after C18, Sunday, done by 12:00. The reviewer: "It would lift the demo score more than anything else here."
- Depends on: B39 item 4 (the same colours)
- Files: src/app/simple/ (the answer screen and its map), the playback code from the Full planner (reuse, do not copy)
- Owner: Jaiv (lane C agent, MacBook)
- Started: Sun 00:46

## Goal

"Create My Event" leads to /check, and its answer never shows the crowd moving. The simulation is our strongest part, and today a visitor only sees it through "Open in Full planner" at the bottom of a long page.

## Interfaces

- Play the run on the answer's own map, starting 5 minutes before the worst moment, looping, with Pause and 1x/4x. Reuse the Full planner's playback and frames; the run already has them.
- On a phone the map sits right under the verdict.
- Crush in red, people small, roads pale (B39 item 5).
- If the run has no frames (a very large crowd), show the worst moment as a still.

## Done when

- [ ] on a phone, a first check of any place shows the crowd moving under the verdict without opening the Full planner
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
