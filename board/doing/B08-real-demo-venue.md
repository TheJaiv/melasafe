# B08 Real demo venue

- Lane: B (app)
- Depends on: B07
- Files: src/shared/examples.ts (shared), public/venues/*
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 21:35 IST

## Goal

Replace the placeholder temple with the real demo venue from DECISIONS.md (HUMANS.md H03).

## Interfaces

- Consumes: A06, B03
- Produces: Trace the real walls, gate, stalls, drop-off and parking in the editor, export, paste into `exampleTemple`, and cache its roads with `fetchRoads` (A06). Keep the field names.

## Done when

- [ ] the example button shows the real place, and the rush run still turns the gate red
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
