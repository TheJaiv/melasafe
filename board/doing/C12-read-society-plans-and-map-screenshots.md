# C12 Read society plans and map screenshots

- Lane: C (AI)
- Depends on: C13 (for the sample image)
- Files: ai/advisor/sketch.py, api/sketch.py, ai/test_sketch.py, src/app/sketch.ts (lane B's file, to parse `roads`; say so in the handoff)
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 23:19 IST

## Goal

`/api/sketch` reads temple and mela plans today. Make it read a housing society plan, a campus map or a Google Maps screenshot too: towers, internal roads, gates, open grounds and parking.

## Interfaces

- Prompt additions:
  - tower, block or building becomes `stall`, labelled with its name;
  - lawn, ground, clubhouse or stage area becomes `target` only when it is labelled as the event place, or is the only open ground; otherwise leave it out, and the user marks it;
  - car parking (including "visitor parking" and "P") becomes `parking`, with capacity from its area (`M2_PER_CAR`);
  - the main gate on a road becomes `gate`, with a `dropoff` just outside it when a road reaches it.
- Response gets `roads: [{ "points": [[x, y], ...], "name": "" }]`: internal road centre lines, in the same metres frame as `elements`. B14 adds them through B15's `addRoad`.

## Done when

- [ ] fixture test with the society sample image (C13): at least 3 stalls, 1 parking, 1 gate and 2 roads
- [ ] the existing temple test still passes
- [ ] a live check on the deployed `/api/sketch` with the sample works
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
