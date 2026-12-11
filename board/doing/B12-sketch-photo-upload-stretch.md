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

- [ ] a photo of a simple drawing gives editable gates and walls
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 21:14, lane C (C10): `/api/sketch` is ready. POST JSON `{"image": "data:image/jpeg;base64,...", "widthM": 120}` (ask the user for the real width of the drawn area). Reply: `{elements, widthM, heightM, model}`, positions in metres from the image centre (x east, y north), ids like `gate-1`, `wall-2`. Resize photos to about 1600 px first (Vercel limit 4.5 MB). 502 means the drawing could not be read. Takes 5 to 10 s.

## Result
