# C10 /api/sketch: photo to layout (stretch)

- Lane: C (AI, Adaption, status)
- Depends on: C03
- Files: api/sketch.py
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 21:09 IST

## Goal

Read a photographed paper plan into layout elements.

## Interfaces

- Produces: POST an image; call a hosted vision model (for example `gemma-4-31b-it`) asking for `LayoutElement` JSON in metres relative to the image centre with a scale the user confirms; validate and return.

## Done when

- [x] a clear test drawing gives the right number of gates and walls (`ai/fixtures/sketch_temple.png`: 2 gates, 2 walls, 1 target, 1 stall; `RUN_LIVE=1 ai/.venv/bin/python -m pytest ai/test_sketch.py -k live` passed 4 runs in a row)

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 21:14: done. Body `{image: data URL (png, jpeg, webp), widthM, heightM?}`; heightM comes from the image's aspect ratio when missing. The model marks points on a 0..1000 grid; `ai/advisor/sketch.py` turns them into metres around the image centre, joins wall pieces that meet, sizes gates from their two ends and parking at 25 m² per car. One retry, 45 s budget, then 502.
- Gotchas: widths are approximate (the test drawing's 8 m gate came back as 10 m), so the user must check them in the editor. The model sometimes adds a spawn point at a road label. Vercel's request limit is 4.5 MB, so B12 should resize photos to about 1600 px before sending.
- Helpers live in `ai/advisor/`, as in C03. Local run: `ai/.venv/bin/python api/sketch.py` (port 8788). Pillow is a dev-only dependency (`ai/requirements.txt`), used by the tests, not by the function.

## Result

`POST /api/sketch` turns a photo of a paper plan into LayoutElements in metres using `gemma-4-31b-it`; the test drawing comes back with the right gates and walls.
