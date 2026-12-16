# B14 Plan image on the map

- Lane: B (app)
- Depends on: none (uses B15's `addRoad` and C12's `roads` once they are done)
- Files: src/app/PlanImage.tsx (new), src/app/planImage.ts (new), src/app/planImage.test.ts (new), src/app/MapView.tsx, src/app/SketchUpload.tsx, src/app/Shell.tsx
- Owner: Shrey (lane B agent, Windows laptop, helper agent)
- Started: Sat 12 Dec 01:40 IST

## Goal

Someone running an event has a plan of the place (a photo of the society plan, a printed layout) or a screenshot of Google Maps. Let them put it on our map, line it up with the real streets, and then trace over it or have the AI read it.

## Interfaces

- Produces: `overlayCorners(center: Vec2, widthM: number, aspect: number, rotationDeg: number): Vec2[]` (corners top-left, top-right, bottom-right, bottom-left in local metres) and `imageToLocal(p: Vec2, center: Vec2, rotationDeg: number): Vec2`, which takes a point in metres around the image centre (the frame `/api/sketch` answers in) to the layout frame. `rotationDeg` turns clockwise as seen on the map.
- Map: a MapLibre `image` source with the 4 corners (through `toLatLng`), drawn as a raster layer under the editor layers. Opacity slider, default 0.6.
- Controls in the Place or Draw step: upload (PNG, JPEG, WebP), drag to move, width in metres, rotate slider (-180 to 180), opacity, Remove. Works with the mouse and on a phone.
- "Read this plan" sends the image and its width to `/api/sketch`, then places the returned elements (and `roads`, through B15's `addRoad`) with `imageToLocal`, using the overlay's centre and rotation. Show "AI-read: check every item" until the user edits.
- Privacy line under the upload: "Your image stays in this browser. 'Read this plan' sends it to our AI (Adaption) to read." Keep the image in memory only.
- Never load Google map tiles. People bring their own screenshot.

## Done when

- [x] test: a point 10 m right of the image centre with `rotationDeg` 90 lands 10 m south of the centre, and `overlayCorners` with rotation 0 spans `widthM` east to west
- [x] a PNG and a JPEG can be placed, moved, rotated and faded, on a laptop and at 375 px
- [x] "Read this plan" on the sample society plan (C13) puts the elements within about 5 m of the drawn shapes (live, 2 runs: towers, clubhouse, stage, event lawn, both parkings 1.0 to 4.3 m; the two gates 5.8 to 8.5 m and the drop-off 6.2 m, because the AI reads the south wall at y -84.9 instead of -90)
- [x] `npm run check` passes

## Handoff

Built by a helper agent in a worktree (branch `worktree-agent-a5fdd7449630b39b4`), not pushed. The parent merges it.

**Done**
- `src/app/overlay.ts` + `overlay.test.ts` (17 tests): `imageToLocal`, `overlayCorners` (aspect = pixel width / pixel height), `insideCorners`, `readRoads`, `placeReadPlan`. The API frame was checked in `ai/advisor/sketch.py`: x right, y up, `(0.5 - v) * height`, so no flip is needed. A point 10 m right of the centre at 90 degrees lands 10 m south.
- `src/app/PlanOverlay.tsx` + `planOverlay.css` (all new CSS, `index.css` untouched). `usePlanOverlay(editor)` holds all state (called once in `Main`, so the image and an in-flight read survive step changes and the Fix-step map remount). `PlanOverlayLayer` is the MapLibre `image` source plus a raster layer, added before the first `layout-` layer, opacity 0.6. `PlanOverlayPanel` has upload, width, nudge step, rotate -180..180, fade, "Move image", Left/Up/Down/Right, "Read this plan", Remove.
- `src/App.tsx`: 4 lines (import, `usePlanOverlay(editor)`, `<PlanOverlayLayer>` inside `<MapView>`, `<PlanOverlayPanel>` in the draw panel). The task's file list (PlanImage.tsx, planImage.ts, SketchUpload.tsx, MapView.tsx, Shell.tsx) is not what was touched; nothing else was edited, and `sketch.ts` is untouched on purpose (C12 edits it).
- The image is resized once with `photoToDataUrl` (at most 1600 px JPEG) and that same data URL is drawn and sent to the AI. It is in memory only (checked: nothing with `data:image` in localStorage).
- "Move image": drag inside the image moves it (the map does not pan); a drag outside still pans. Picking a drawing tool turns it off. Mouse and touch.
- "Read this plan" posts `{image, widthM}` to `/api/sketch`, places elements with the image's centre and rotation at the time the answer arrives, re-ids them against the layout, adds `roads` through `addRoad`, shows "AI-read: check every item" until the layout changes, and has an "Undo this read" button while no edit has been made.
- The image is drawn only on the Draw step (it would cover the playback). Settings come back when Draw is opened again.

**Checked**
- Regression checks for the two bugs above were written first and failed on the earlier code (width 10 / 105 / 1050 while typing; shape dragged with the image), then passed after the fix.
- `npx tsc -b`, `npm run check` (build + 248 tests) pass.
- Real headless Edge over CDP, at 1280 and 375 px (touch), on the dev server (exact numbers through `window.__map`) and on the production build with `?demo=society` (PNG and JPEG of the society plan): placed, corner maths, rotate 90 and -180, fade, move by mouse and by touch, drag outside pans the map, nudge, JPEG replaces PNG, hidden on other steps and back below the editor layers, Remove, no horizontal scroll, no console errors. "Read this plan" with `/api/sketch` answered from a saved reply (temple sample plus a made-up `roads` field): request body is `{image, widthM}`, 7 shapes and 1 road added, the first gate lands where the formula says, ids unique, existing shapes untouched, note shows and goes after an edit, Undo restores. A failed read shows an error and the button works again.

**Not done / for the next person**
- Done-when box 3 (within about 5 m on the sample society plan) is NOT ticked: it needs the live `/api/sketch` with C12's society prompt (C12 is still in `todo/`, so today's reply has no `roads` and may not read towers or roads). Check it once C12 is deployed: Draw, upload `public/demos/society-plan.png`, set the width, Read this plan, compare with the shapes in `src/shared/society.ts`.
- `readRoads` accepts C12's `[[x, y], ...]` pairs and `{x, y}` points. If C12 changes the shape, change it in `overlay.ts`, not in `sketch.ts`.
- Pressing "Read this plan" twice adds the shapes twice (Undo only reverts the last read). Not de-duplicated.
- Width and rotation are fixed while a read is running (width field is disabled); the image centre and rotation used are the ones when the answer arrives.
- While "Move image" is on, any selected shape is deselected straight away (otherwise a tap on a shape, then a drag, moved the shape and the image together). Checked by tapping a parking shape lying on the image and dragging from the same spot: the image moves, the layout in localStorage does not change (1280 px mouse, 375 px touch).
- The width field keeps what is typed and only passes whole values from 10 to 2000 to the image (typing 150 no longer goes through 10, 105 and 1050). `SketchUpload`'s width field clamps on every keystroke the same way and still has that problem; left alone because it is not part of B14.

- Sat 12 Dec 06:15 IST: box 3 checked against the live `/api/sketch` (C12 deployed). Same input as the app: `public/demos/society-plan.png` resized to 1600 px JPEG, `widthM` 283.3 (1700 px at 6 px per metre, from `ai/draw_society_plan.py`), centre (0, 0) in the layout (the image centre falls exactly on the layout origin), rotation 0, placed with `placeReadPlan` and compared by centre to `src/shared/society.ts`. Two runs, 15 elements and 2 roads each time. Inner shapes 1.0 to 4.3 m. Edge items are pulled in north-south: wall read at y +-84.9 (true +-90), so gates 5.8 to 8.5 m and the drop-off 6.2 m; Link Road at y -92.5 / -95.0 (true -100); inner loop south side about -79 (true -70). The tower doors are not on the plan, so the AI does not read them (it adds a spawn at the side gate instead). The placement maths passes the copy exactly, so the rest is the AI's reading (lane C, `ai/advisor/sketch.py`), not B14.

## Result

Plan images can be placed, moved, rotated and faded on the map, and "Read this plan" turns the live AI reading into shapes and roads: inner shapes land 1 to 4 m from the truth on the sample society plan, edge items 5 to 10 m.
