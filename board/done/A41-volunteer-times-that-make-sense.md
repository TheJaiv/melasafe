# A41 Volunteer times and card checkpoints that make sense

- Lane: A
- Depends on: nothing
- Files: src/sim/eventPlan.ts (planTimeline, nextActions), src/app/printText.ts (cards, with lane B)
- Wanted on live by: Thu 17 Dec, 4 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner: Aditya's Mac (lane A agent)
- Started: Thu 17 Dec 08:50 IST

## The bugs (16 Dec review)

- Pushkar demo: "volunteers in place before 5:49 AM" for an event that starts at 5:00 AM, with the crush at 5:51. Two minutes is no margin.
- The volunteer card's first checkpoint "By 5:30 AM: 210" comes before the shift starts (5:49).
- The Hindi card (after "Write the safety plan") shows two times for one post: "05:00 - 07:30" and "Time: 5:49 AM to 7:30 AM".

## The change

- Volunteers are in place 30 minutes before the first people arrive, or 30 minutes before the event starts, whichever is earlier. Their shift ends when everyone is through (as now).
- Card checkpoints fall only inside the shift.
- One time per post on every card, in both languages, from the same source.

## Done when

- [x] tests for the three cases above, in English and Hindi
- [x] the Pushkar demo's papers show the new times
- [x] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Handoff

Thu 17 Dec 09:05. Built. The first timeline line is "Every volunteer in their place", 30 minutes before the start (or the first arrivals if earlier); cards, "Do first" and the visitor page read their start from it. A card's end runs until the last people are due. A written card that carries its own clock times is replaced by the planner's duty.

- Demo results made again; only the timelines changed (checked field by field), so `demo-pictures` was not run: pictures do not read the timeline.
- Pushkar now: 16 volunteers, 4:30 to 7:30 AM, check counts 5:30 to 7:00.
- Open: the live-site check at 390 and 1366 px.

## Result

Done. Checked on the live site Thu 17 Dec 13:25: Pushkar volunteers in place by 4:30 AM, cards 4:30 to 7:30 with counts 5:30 to 7:00, one time per post in English and Hindi.
