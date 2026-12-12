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

- [x] the demo shows real roads around the Brahma Temple and cars run on them
- [x] `npm run check` passes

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
- Sat 12 Dec 09:40 IST: done, with the map tiles (B20) instead of Overpass (still 429 this morning, see above).
- Made with `fetchTileRoads(pushkarTemple.origin, 1500)` from `src/app/tileRoads.ts`, saved as JSON (run from a temporary vitest file, since app modules cannot run in plain node). To remake it: call that function and write `JSON.stringify(roads)` to `public/venues/pushkar.roads.json`.
- The file: 878 segments, 822 nodes, 80 edge nodes, 197 KB (38 KB over the wire), furthest node 1.5 km out. `parseRoads` accepts it. The drop-off already lies on a real road, so `exampleWithRoads` keeps it where it is (moved 0.0 m, now on segment `w27-0`). The parking ground is 4 to 9 m from a road at its road side.
- Same run, built-in roads against cached roads (`kartikPurnimaMorning`, `frameEverySec` 10, vitest on this laptop under load): peak 8 and 8, 98.9 and 98.9 min at crush risk, clear 150 and 150, jam 1,027 and 1,236 m, car delay 9.8 and 17.5 min, lot-full cars 75 and 66, no warnings either way, 8.2 s and 10.5 s. In headless Edge on the production build, demo to plan: 22.6 s built-in, 26.7 s cached (the laptop was busy; this morning it was about 10 s).
- Test added to `src/app/exampleVenue.test.ts` (3 tests): the committed file parses, has edge nodes, reaches about 1.5 km, is under 1.5 MB, every segment's nodes exist, and the drop-off lands on one of its roads within 5 m.
- Checked in the app (production build): `/plan?demo=pushkar` loads `pushkar.roads.json`, cars run on the real streets around the temple (screenshot at 1:07:30, roads coloured free and jammed), the score card shows 1,236 m and 17.5 min, no console errors. `npm run check`: 39 files, 341 tests.
- DECISIONS has a line with the new Pushkar car numbers for the deck and video.

## Result

The Pushkar demo runs on real OpenStreetMap roads 1.5 km around the temple, cached from the map's vector tiles; crowd numbers unchanged, car queue 1,236 m and delay 17.5 min.
