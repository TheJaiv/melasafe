# C19 The 3 lakh Chinnaswamy run as a short video: on the site and in the deck

- Lane: C (Jaiv's Mac; touches lane B's front page and deck, noted in DECISIONS), after the "Nothing is short here" fix. Wanted on the live site by 13:00 Sunday, so the demo video can use it.
- Depends on: C18
- Files: scripts/backtest-chinnaswamy/, public/backtests/, src/app/Home.tsx, src/app/home/, the /validation section, docs/MelaSafe-deck.pptx
- Owner: Jaiv (lane C agent)
- Started: Sun 09:40

## Goal

Jaiv: show the 3 lakh simulation "in the persentation or something like load its video once or like load it in site so everytime we open site one map is loaded". The browser cannot run 3 lakh people, and today the site shows only a still map. Run it once, save it as a video, and play that one file everywhere.

## The recording

- Setup `three-open`, 300000 people, seed 2025: the run behind the still map. It took about 6 to 7 minutes on this Mac. Its summary must match `results/three-open-300000-2025.json` (apart from `engine` and `runSec`); if it does not, stop and say so.
- Each frame shows the density on the streets at that minute, in the app's own colours (bands at 3, 5 and 7 people per m²), on the same crop as `draw_heat.py`: streets, stadium outline, gate names, where people died, the OpenStreetMap credit. Not one dot per person.
- On the picture: the clock, how many people are outside, and "Stadium full" from the moment the run says so. All from the run, none typed in.
- MP4 (H.264, no sound), 15 to 25 seconds, 3 MB or less, and a still of the worst moment as the poster. `public/backtests/chinnaswamy-3-lakh.mp4` and `.jpg`.
- ffmpeg is not installed on this Mac. Keep the script that makes the video in `scripts/backtest-chinnaswamy/`, and any raw frames out of git.

## Where it plays

1. **Front page:** in the place of the drawn moving dots (`CrowdScene`), so a real map is moving when the site opens. The line "The moving dots are a drawing" goes. Keep the rest of the page as lane B made it.
2. **/validation**, in "At the crowd that came: 2 and 3 lakh people", above the still map.
3. **The deck** (docs/MelaSafe-deck.pptx). It has 11 slides and the limit is 10, so:
   - Merge slides 5 (Elphinstone) and 6 (Chinnaswamy) into one, as section 5 of docs/deck.md already has them. Elphinstone leads with its three results (8 of 8 runs, what the bridge holds, 0 of 8 with both precautions). Chinnaswamy gets the video, embedded, with the poster so it still reads in a PDF, and one line: the model flags 13 of 14 gates at 40,000 people, so it shows the whole frontage at risk, not which gate. The rest goes in the speaker notes.
   - Replace the old "No tested change makes 6,700 people safe" line on the Pushkar slide (slide 7 now, slide 6 after the merge) with the wording in docs/deck.md.
   - Correct the page numbers after the merge. Change nothing else, and look at every slide as a picture before pushing.

On the site: the poster shows at once and the video loads after it, so the page is not slower to open. It plays by itself, muted and looping, with a Pause button. People who ask their device for less motion get the poster and a Play button.

## Wording (people died here)

- Beside the video, always: "Simulation, not footage. 3 lakh people around Chinnaswamy Stadium, Bengaluru, 4 June 2025, with three gates open. Which three is our assumption." Link it to /validation.
- Never say or suggest that it predicted where people died: at this crowd size every gate reaches crush density.

## Done when

- [x] the recording's numbers match the committed run (205.4 minutes at crush density, full at 3:15 PM, and everything else in the summary)
- [x] the live front page shows the map moving without a click, at 375 and 1366 px, light and dark
- [x] /validation plays the same file
- [x] the deck has 10 slides, slide 5 has both past crushes and plays the video, and the Pushkar slide (6) has the new line (every slide looked at as a picture in Keynote, which finds the movie and loops it; not opened in PowerPoint)
- [x] `npm run check` passes (598 tests)

## Handoff

The video, the front page, /validation and the deck are done and checked on the dev server (375 and 1366 px, light and dark, Pause and Play, less motion). Next: check them on live.

- `npx tsx run.ts three-open 300000 2025 --record` writes the street density every 30 s to `raw/` (72 MB, not in git) and stops with an error when the numbers are not the committed ones. It took 270 s.
- `python3 make_video.py raw/three-open-300000 ../../public/backtests/chinnaswamy-3-lakh` draws the pictures and encodes them with macOS itself (`encode.swift`), so no ffmpeg. 22.6 s, 2.8 MB; the poster is 5:13 PM, the moment with the most street at crush density.
- The people outside are rounded to 100 on the picture. The open gates are the ones people came in by in the run.
- `CrowdScene.tsx` and `walkers.ts` (the drawn dots) are deleted: nothing else used them.

- **Show the deck and make its PDF in PowerPoint, not Keynote.** Keynote leaves out the chart on slide 9 (it did with the old deck too), and its PDF shows the video's first picture, an empty map at 2 PM, instead of the poster.
- Slide 1 still has a picture of the old front page, with the drawn dots. Not touched: the brief says to change nothing else.

## Result

On live since Sun 10:05, build `0a01dd6`: the front page at 375 and 1366 px, light and dark, and /validation. It started by itself within 2 seconds in 6 of 6 cold loads, and with less motion asked for it shows the poster and Play. Left for a person: open the deck in PowerPoint and see slide 5 play; a new picture of the front page for slide 1.
