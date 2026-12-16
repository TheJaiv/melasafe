# B50 Clean code before judges read it

- Lane: B (any free lane)
- Depends on: after B45 and B48 (same files)
- Files: src/app/useTrafficPlan.ts, src/app/useEventPlan.ts, src/app/useSimulation.ts, src/App.tsx
- Wanted on live by: Thu 17 Dec, 6 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner: Aditya (lane B session, MacBook)
- Started: Wed 16 Dec 15:30 IST

- Remove the dead traffic-plan mock: useTrafficPlan.ts:10 imports something that is always undefined, and :28 still builds a hidden mock plan on every run (App.tsx:53 already hides the traffic plan). Also useEventPlan.ts:17-21, useSimulation.ts:11-23 and the "until lane A..." comments.
- Clear both build warnings (IMPORT_IS_UNDEFINED, INEFFECTIVE_DYNAMIC_IMPORT).
- Load the planner (MapView) lazily: App.tsx:6 imports it directly, so /, /demos and /validation download 520 kB gzip more than they need.

## Done when

- [ ] `npm run build` prints no warnings except chunk size
- [ ] the front page downloads at least 400 kB less (handoff gives before/after)
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors
