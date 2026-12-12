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

- [x] on a phone, a first check of any place shows the crowd moving under the verdict without opening the Full planner
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

The answer's own map now plays the run, over and over from 5 minutes before the worst moment to 10 after it. On a phone it sits right under the verdict; on a desktop it fills the right side.

- The Full planner's canvas and clock are reused (`PlaybackCanvas`, and `usePlaybackClock` with a loop). Pause, 1x and 4x, the clock time, and a switch between "The crowd" and "The plan", which brings back the plan's pins. The controls are under the map, so they never cover it or the map credit.
- The map zooms to where the crowd is. The printed plan still frames the whole venue.
- Free-flowing roads are thin and pale everywhere, the Full planner included (that part of B39 item 5). With nobody in a car no roads are drawn.
- People who ask their device for less motion get it paused.
- Checked at 375 and 1366 px, light and dark, with the Pushkar example. "Where the crowd packs" stays below as the still picture.
