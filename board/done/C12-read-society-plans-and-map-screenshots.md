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

- [x] fixture test with the society sample image (C13): at least 3 stalls, 1 parking, 1 gate and 2 roads (`RUN_LIVE=1 ai/.venv/bin/python -m pytest ai/test_sketch.py -k live`: 6 stalls, 2 parking, 2 gates, 2 roads, 3 runs in a row)
- [x] the existing temple test still passes (3 runs in a row)
- [x] a live check on the deployed `/api/sketch` with the sample works (11 s; Link Road and the inner road come back)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 23:30: done. The prompt now covers society and campus plans and online map screenshots: towers, blocks, wings and the clubhouse are stalls with their names; halls people go into (darshan hall, pandal) are targets, never also stalls; a lawn is the target only when labelled as the event place or when it is the only one, and never the whole site; parking includes visitor and stilt parking and "P". The reply has `roads` (centre lines in metres, closed loops kept as one road), and `add_dropoffs` puts a drop-off on the road by each gate within 20 m of one.
- Lane B file touched, as the task allows: `src/app/sketch.ts` gets `sketchRoads(reply)` for B14 to feed into B15's `addRoad`; test in `src/app/sketchRoads.test.ts`.
- The sample plan now draws the inner roads as grey bands labelled INNER ROAD, as real plans do; with dashed lines Gemma often missed them.
- Gotchas: reading takes 10 to 30 s; the model sometimes adds a spawn at a road label; gate widths are approximate. The whole-compound-as-target mistake was fixed in the prompt, but keep an eye on it with real plans.

## Result

/api/sketch reads society plans and map screenshots into buildings, parking, gates, the event place, drop-offs and road centre lines; the sample plan and the temple drawing both pass live.
