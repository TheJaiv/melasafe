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

- [ ] test: a point 10 m right of the image centre with `rotationDeg` 90 lands 10 m south of the centre, and `overlayCorners` with rotation 0 spans `widthM` east to west
- [ ] a PNG and a JPEG can be placed, moved, rotated and faded, on a laptop and at 375 px
- [ ] "Read this plan" on the sample society plan (C13) puts the elements within about 5 m of the drawn shapes
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
