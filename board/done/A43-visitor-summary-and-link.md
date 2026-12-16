# A43 The visitor summary and the slim visitor link

- Lane: A
- Depends on: nothing
- Files: src/sim/visitor.ts (new), src/app/visitorLink.ts (new, beside planLink.ts), tests
- Wanted on live by: Thu 17 Dec, 12 noon IST (D09 and B52 build on it)
- Design: docs/superpowers/specs/2026-12-16-visitor-page-design.md (read it first; it decides the scope)
- Owner: Aditya (lane B agent, taking a lane A task)
- Started: Wed 16 Dec 18:02

## What to build

- `visitorSummary(layout, scenario, result, plan)`: from the run the organiser already did, with no new simulation:
  - expected crowd level near the busiest spot per 10 minutes (0 comfortable, 1 crowded, 2 crush risk), as clock times;
  - the busy window and the quieter times before and after it;
  - per way in: its share of people and when it is busiest;
  - per parking area: when it fills (or "does not fill"), and the cars that will not fit;
  - the volunteer posts (place, duty, time) and a default meeting point: the post nearest the busiest way in.
- `VisitorPayload` (`v: 1, kind: 'visitor'`): event name, date and start, map origin, the event spot outline, ways in, gates, parking (with capacity), drop-off points, exits, volunteer posts, optional helpline, "volunteers wear", meeting point, and the summary. Nothing else: no walls, roads or fixes, and never a photo.
- `encodeVisitor` / `decodeVisitor` with the same deflate-raw and base64url as planLink.ts, for `/go#v=<code>`. Simplify outlines (fewer points, 1 m rounding) until the link is under `QR_MAX_CHARS`.
- A helper giving each point's lat/lng for the Directions links.

## Done when

- [x] tests: the summary of the Pushkar demo has its busy window at 5:51 to 7:30 AM, matching the result page
- [x] every demo's visitor link is under 1,800 characters (test)
- [x] decode(encode(x)) equals x (test)
- [ ] checked on the live site at 390 and 1366 px, light and dark; no console errors (no screen in this task: it is checked with D09 and B52)

## Result

Done in fd2a402. `visitorPayload(...)` makes the payload, `visitorLink(origin, payload)` the link, `decodeVisitor(code)` reads it. Links: Pushkar 972 characters, society 908, Kashi 881, example temple 840, Chinnaswamy 1,340. The three Elphinstone demos have none, because there everyone leaves. How to use it, and where it differs from this task: DECISIONS, Wed 16 Dec 18:15.
not on live yet: fd2a402
