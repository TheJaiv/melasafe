# B12 Sketch photo upload (stretch)

- Lane: B (app)
- Depends on: B03, C10
- Files: src/app/SketchUpload.tsx
- Owner:
- Started:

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

## Result
