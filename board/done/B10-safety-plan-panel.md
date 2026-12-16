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

- [x] Hindi and English both render
- [x] if the API fails, the fallback plan still shows
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 20:55, lane C (C03): `/api/advise` is ready. For `npm run dev`, run `ai/.venv/bin/python api/advise.py` (serves port 8787, key from `.env`) and proxy `/api` to `http://127.0.0.1:8787` in `vite.config.ts` (shared file). The reply always has `model`; show "template plan" when it is `fallback`. A call takes 5 to 15 s, so show a loading state.

- Fri 11 Dec 23:20, lane B: done. `src/app/PlanPanel.tsx` (`usePlan`, `PlanPanel`, `VolunteerPins`) and `src/app/plan.ts` (+ test): `adviseRequest`, `parsePlan`, `localPlan`, `modelLabel`. Plan step needs a fresh run (offers "Run simulation"); English / हिन्दी toggle; POSTs to `/api/advise` (30 s timeout); numbered volunteer pins on the map match the numbered list; "Written by: gemma-4-31b-it (Adaption)" or "template plan". A checked fix from the Fix it step is sent as `fix` + `after`.
- If `/api/advise` cannot be reached at all (no network, local dev without the Python server), `localPlan` writes an English or Hindi template on the device, labelled as such. The server's own `fallback` plan is shown as a template plan too.
- Checked in headless Edge through a proxy to the live API: real model replies in English (4 pins) and Hindi (5 pins) in 6 to 7 s; with `/api/advise` blocked, both template plans show at 390 px. No console errors.
- Note for lane C: the model spelled the label "Sanctum" as "Sancutm" in Hindi output once.

## Result

Plan step writes the safety plan in English or Hindi from the run (and a checked fix), with numbered volunteer pins on the map, and a template plan on the device when the API is down.
