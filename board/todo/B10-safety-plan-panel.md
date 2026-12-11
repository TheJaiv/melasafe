# B10 Safety plan panel

- Lane: B (app)
- Depends on: B09, C03
- Files: src/app/PlanPanel.tsx
- Owner:
- Started:

## Goal

Show the AI safety plan in Hindi or English, with volunteer spots on the map.

## Interfaces

- Consumes: `AdviseRequest`, `SafetyPlan`
- Produces: POST `AdviseRequest` to `/api/advise`, show `SafetyPlan`: summary, changes, announcements; pins for `volunteerSpots`; language toggle (en, hi at least); loading and error states; show which model wrote it.

## Done when

- [ ] Hindi and English both render
- [ ] if the API fails, the fallback plan still shows
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
