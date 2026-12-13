# B41 A "Run simulation" button on the quick check's answer

**On hold (Sun 14:10): do not start.** Jaiv saw that the answer already shows the crowd moving. Waiting for a yes or no on playing the whole event.

- Lane: C (Jaiv's Mac; lane B's files, noted in DECISIONS). **Live by 14:45 Sunday.** If it is not ready by then, leave it out: the video is being recorded and submission is at 4 PM.
- Depends on: B40
- Files: src/app/simple/Answer.tsx, src/app/simple/CrowdPlayer.tsx, src/app/simple/simple.css, src/app/PlaybackLayer.tsx
- Owner:
- Started:

## Goal

Jaiv: "add a run button in the easy view when simualtion is done bcoz when i want to see the simulation i need to switch to expert mode and a lot of thing so simple run button will do the hob".

Today the answer loops only the 15 minutes around the worst moment, with a small Pause in the corner. There is no way to watch the whole event, and "Go further" even says "Watch the crowd move" and sends people to the Full planner for it.

## What to build

- A large button, **Run simulation**, right under the verdict, as soon as the run is done. One click, no other choices.
- It plays the same run the answer is about, from the start of the event to the end, on the answer's own map. Nothing is simulated again.
- While it plays, the controls under the map are the Full planner's `Timeline` (Pause, the slider with the time of day, the speeds). Reuse it; do not copy it.
- Start at the speed from `SPEEDS` that shows the whole event in about 30 seconds or a little more.
- On a phone, the click also scrolls the map into view. If "The plan" is showing, it switches to "The crowd".
- At the end it stops, and the button says **Run again**. A small "Back to the worst moment" returns to today's loop.
- Until the button is pressed, the answer stays as it is now: the loop around the worst moment.
- No button when the run has no frames.
- "Go further" no longer says "Watch the crowd move": only what the Full planner adds.

## Done when

- [ ] on the live site, /check, "See an example", one click on Run simulation plays the event from its first minute to its last, at 375 and 1366 px, light and dark
- [ ] the same works for a place of your own with a crowd that is not safe
- [ ] people who ask for less motion: nothing moves until they press Run simulation
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)
