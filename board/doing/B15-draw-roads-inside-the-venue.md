# B15 Draw roads inside the venue

- Lane: B (app)
- Depends on: none
- Files: src/app/editor/editorModel.ts, src/app/editor/EditorPanel.tsx, src/app/editor/EditorLayer.tsx, src/app/editor/useEditor.ts, src/app/editor/editorModel.test.ts
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Sat 12 Dec 00:55 IST (B16 waits on A18)

## Goal

Roads inside a housing society or campus are often missing from OpenStreetMap, so cars cannot reach the parking inside. Let the user draw them.

## Interfaces

- Produces: `addRoad(layout: Layout, points: Vec2[], opts?: { name?: string; oneway?: boolean }): Layout` and `removeRoad(layout: Layout, segmentId: string): Layout` in editorModel.ts. B14 uses `addRoad`.
- A new road is a `RoadSegment` with kind `service`, 1 lane, two-way unless `oneway` is set. Each end snaps to an existing `RoadNode` within 10 m. If none, and it is within 8 m of an existing segment, split that segment at the nearest point (two segments replace it, keeping kind, lanes, oneway and name). Otherwise the end gets a new node.
- Editor: a "Road" tool (click points; double-click or Enter finishes), drawn in the road colour. Select and Delete removes a drawn road.

## Done when

- [ ] test: snapping to a node within 10 m reuses that node
- [ ] test: a road from a parking lot to the middle of an existing road splits it, and a run then parks cars in that lot (`result.lots` if A15 is done, otherwise no "stranded cars" warning)
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
