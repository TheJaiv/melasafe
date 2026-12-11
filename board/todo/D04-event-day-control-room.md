# D04 Event-day control room

- Lane: D (or B after B20 if no D agent is running)
- Depends on: A14 (safe limit); H08 for shared sync (works on one device without it)
- Files: src/live/ (new), api/live.py (new), ai/test_live.py (new), src/main.tsx (one route)
- Owner:
- Started:

## Goal

Turn the plan into something used on the day, not only before it: volunteers count at the gates on their phones, and the control room sees people inside against the safe limit and gets told when to act.

## Interfaces

- From the plan screen, "Start event day" creates a live event: id, gates, safe limit, plan actions. It gives a control-room link and one link per gate (no login; the id is unguessable).
- Gate page: big buttons "+1", "+10" in and out, the gate's name, and the instruction for that gate from the plan.
- Control room: people inside against the safe limit (a bar with the density colours), inflow per gate over the last 5 minutes, "at this rate the limit is reached in about N minutes" (plain arithmetic), and the plan's actions when they apply ("Pause entry at the main steps", "Send cars to Parking B").
- Sync: `api/live.py` keeps counts in Upstash Redis (Vercel Marketplace) through `KV_REST_API_URL` and `KV_REST_API_TOKEN` when they are set; without them, the pages say "one device only" and keep counts in the browser. Rate-limit it like C14. Events expire after 48 hours.

## Done when

- [ ] two browser windows on the same event see each other's counts (when H08 is done), or one device works without it
- [ ] the forecast and the actions follow the counts
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
