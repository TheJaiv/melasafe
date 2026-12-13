# B42 The results, one job to a page

- Lane: B files, built by the coordinator at Jaiv's direct ask (Sun 14:12), on localhost first, pushed to live on their word (14:45)
- Files: src/app/results/, src/app/simple/, src/App.tsx, src/app/PrintPack.tsx

## Goal

Jaiv: "all the features are not clearly visible ... All the features are just stacked up together ... At the end, when the simulation is complete, I know what all the features are."

## Result

- The Quick check and the Full planner now end on the same results pages, with no side panel: Result, Make it safer, If more come, On the day, Papers, Share, How we know. A strip at the top names all seven on every page, each with what this run found.
- Result: the verdict, the safe number, when and where the crush risk is, and why, in a few words each; the crowd on a wide map; "Run the whole event" (this is B41); "Get banners and positions".
- The full sentences, what was not counted and the assumptions moved to How we know. Nothing was dropped: the result still says what was not counted, in one line, with a link.
- The start page shows a picture of the example's own result (scripts/start-picture.mjs makes it). The questions sit on a full-width map.
- The page is in the address (#papers), so Back works and nothing runs twice.
- Removed: EventPlanPanel, PlanGuide and the old CrowdPlayer, which nothing uses now.
- Checked at 390, 1366 and 2000 px, dark and light; a place of our own from search to printed plan; the society, Pushkar and Kashi demos; a plan link.

Not done: the Full planner's two drawing steps still have their panel at the side.

## The final review (Sun 14:58): 8/10 overall, interface 8/10 (was 7.5 and 6.5)

Fixed the same hour:
- **Safety:** volunteers were told to be in place before the busiest arrivals even when the crowd packs before that. Now it is whichever comes first, in the plan's timeline, Do first, Share and the printed plan (`planTimeline`).
- The /check example runs as the Pushkar demo does, so both say about 1,700 people and 16 volunteers; the front page and README match.
- How we know explains the 66 vehicles; a crowd that is leaving reads "600 leave, 344 fit"; the Elphinstone map opens at the stairs.
- The loop starts at the worst moment. On phones the page names stay at the foot of Result too, and the header fits.

Left for later: the size of an open-ground event cannot be set; "Tight" beside a larger safe number reads oddly; the written Hindi plan is only in the Full planner; /validation is long; /demos cards show no verdicts.
