# B08a Cache real roads for the demo venue

- Lane: B (app)
- Depends on: A06, B08
- Files: public/venues/pushkar.roads.json
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Sat 12 Dec 09:10 IST

## Goal

Split from B08: replace the hand-drawn roads of the Pushkar demo venue with real OpenStreetMap roads, cached so the demo works offline.

## Interfaces

- Consumes: `fetchRoads` (A06), `pushkarTemple` in `src/shared/examples.ts`
- Produces: `public/venues/pushkar.roads.json` (1.5 km around the Brahma Temple, `node scripts/cache-roads.ts 26.4873527 74.5488305`); the demo button loads it when it parses and snaps the drop-off onto it (B08). Until then the demo uses the roads within about 0.6 km embedded in `pushkarTemple`. Overpass was rate-limiting on 11 Dec evening.

## Done when

- [ ] the demo shows real roads around the Brahma Temple and cars run on them
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 11 Dec 23:40 IST (helper agent): NOT DONE. Overpass refused every request, so there is no `public/venues/pushkar.roads.json` and nothing was fabricated.
- Tried `node scripts/cache-roads.ts 26.4873527 74.5488305 1500 public/venues/pushkar.roads.json` six times, at 23:15, 23:16, 23:18, 23:24, 23:31 and 23:40 (gaps of 1 to 9 minutes). Each run failed with `status 429` from `https://overpass.private.coffee/api/interpreter` within about 8 s. That is 3 requests per run (the script retries itself after 2 s and 4 s), so about 18 requests in all. `GET /api/status` on the same host answered 500 once.
- The script and `src/sim/osm.ts` only know that one server (`OVERPASS_URL` is a constant). overpass-api.de is banned for us (DECISIONS.md, 21:35), so it was not tried. A second server would be a lane A change plus a line in DECISIONS.md, so I did not add one.
- Next step: run the same command from another network or laptop (a phone hotspot is the quickest check of whether it is a per-IP limit), or ask lane A to add a second server. Then check the file: under about 1.5 MB, at least one `edge` node, `parseRoads` accepts it, and `exampleWithRoads(roads)` moves the drop-off to a road whose id starts `w209816501-` (the built-in drop-off sits on OSM way 209816501, at x -30.2, y 15.1, so it should move only a few metres). The parking ground should lie within about 30 m of a road.
- Baseline to compare against (built-in 0.6 km roads, `pushkarTemple` + `kartikPurnimaMorning` + `APP_SIM_OPTIONS`, measured with `simulate` on this laptop): peak 8.0 people/m2 at 3226 s, 98.7 min at crush risk, 1,027 m longest car queue, 9.8 min average car delay, time to clear 150 min (the whole run), 75 cars that found the lot full (200 parked), no warnings, 4.8 s to run. Stop and report if the cached roads add a "cars had no road" warning or the run takes over about 10 s.
- Gotcha: `src/app/useSimulation.ts` cannot be imported by tsx or plain node (it uses Vite's `import.meta.glob`). In a scratch script, write `{ ...DEFAULT_SIM_OPTIONS, frameEverySec: 10 }` instead. Vitest is fine.
- Still to do once the file exists: a test in `src/app/exampleVenue.test.ts` that reads the committed JSON from disk (checks `parseRoads`, an edge node, and that the drop-off snaps), then `npm run check`.
- Fri 11 Dec about 23:55 IST: tried again from a phone hotspot (different IP). Still `status 429`, so it is not only a per-IP limit on the home network.
- Sat 12 Dec 04:12 to 04:34 IST (scheduled retry): NOT DONE. `GET /api/status` answered 500. A tiny one-node query got 200 from private.coffee, so B08a was claimed, but the real road query failed with `status 429` at 04:14, 04:23 and 04:34 (10 minutes apart, 3 requests per run). Also sent the same query once to overpass-api.de from a scratch script (not committed): it answered "Your queries are permanently banned", which confirms the DECISIONS.md note. Do not try it again. Unclaimed and moved back to todo. Nothing was written to `public/venues/`.
- Next step is unchanged: a different server (lane A change plus a DECISIONS.md line) or a later retry when private.coffee recovers.

## Result
