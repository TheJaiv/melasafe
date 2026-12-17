# A41 Volunteer times and card checkpoints that make sense

- Lane: A
- Depends on: nothing
- Files: src/sim/eventPlan.ts (planTimeline, nextActions), src/app/printText.ts (cards, with lane B)
- Wanted on live by: Thu 17 Dec, 4 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner:
- Started:

## The bugs (16 Dec review)

- Pushkar demo: "volunteers in place before 5:49 AM" for an event that starts at 5:00 AM, with the crush at 5:51. Two minutes is no margin.
- The volunteer card's first checkpoint "By 5:30 AM: 210" comes before the shift starts (5:49).
- The Hindi card (after "Write the safety plan") shows two times for one post: "05:00 - 07:30" and "Time: 5:49 AM to 7:30 AM".

## The change

- Volunteers are in place 30 minutes before the first people arrive, or 30 minutes before the event starts, whichever is earlier. Their shift ends when everyone is through (as now).
- Card checkpoints fall only inside the shift.
- One time per post on every card, in both languages, from the same source.

## Done when

- [ ] tests for the three cases above, in English and Hindi
- [ ] the Pushkar demo's papers show the new times
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors
