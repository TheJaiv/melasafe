# B12 Sketch photo upload (stretch)

- Lane: B (app)
- Depends on: B03, C10
- Files: src/app/SketchUpload.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 21:19 IST

## Goal

Photograph a paper plan and get an editable layout.

## Interfaces

- Consumes: `/api/sketch` (C10)
- Produces: Upload or camera input, POST the image to `/api/sketch`, load the returned `Layout` elements into the editor for checking.

## Done when

- [x] a photo of a simple drawing gives editable gates and walls
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 21:14, lane C (C10): `/api/sketch` is ready. POST JSON `{"image": "data:image/jpeg;base64,...", "widthM": 120}` (ask the user for the real width of the drawn area). Reply: `{elements, widthM, heightM, model}`, positions in metres from the image centre (x east, y north), ids like `gate-1`, `wall-2`. Resize photos to about 1600 px first (Vercel limit 4.5 MB). 502 means the drawing could not be read. Takes 5 to 10 s.

- Fri 21:45 (Shrey, lane B): done. `src/app/SketchUpload.tsx` (a "Start from a photo of a paper plan" box under the Draw tools) and `src/app/sketch.ts` (tested: resize to 1600 px, check the reply, fresh ids). Asks for the real width of the drawn area, sends `{image, widthM}` to `/api/sketch`, shows what was found, and "Use these shapes" replaces the drawn elements (origin and roads stay). Tells the user to check gate widths.
- No `capture` attribute on the file input, so phones offer both camera and gallery.
- Checked end to end: headless Edge on a local dev server that forwards /api to the live Vercel deploy (throwaway config in node_modules/.local-proxy, not in the repo), uploading `ai/fixtures/sketch_temple.png`: 7 s, found 2 gates, 2 walls, 1 stall, 1 target, 1 spawn, loaded and saved; no console errors. Gate widths came back rough (10.6 m and 4 m).

## Result

Photo of a paper plan -> editable gates, walls and stalls in the editor via /api/sketch.
