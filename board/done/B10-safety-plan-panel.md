# B10 Safety plan panel

- Lane: B (app)
- Depends on: B09, C03
- Files: src/app/PlanPanel.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Fri 11 Dec 22:55 IST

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

- Fri 20:55, lane C (C03): `/api/advise` is ready. For `npm run dev`, run `ai/.venv/bin/python api/advise.py` (serves port 8787, key from `.env`) and proxy `/api` to `http://127.0.0.1:8787` in `vite.config.ts` (shared file). The reply always has `model`; show "template plan" when it is `fallback`. A call takes 5 to 15 s, so show a loading state.

## Result
