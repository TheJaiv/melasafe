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

- [x] `npm run build` prints no warnings except chunk size
- [x] the front page downloads at least 400 kB less (handoff gives before/after)
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Result

The front page downloads 100 kB gzip instead of 554 kB (script 77 instead of 530, styles 23 as before). `npm run build` prints only the chunk-size note.

- Each page loads when it opens (`src/Pages.tsx`). Only /check and /plan download the map and the simulator; /demos and /validation stay under 140 kB.
- Gone: `useTrafficPlan.ts`, the mock event and traffic plans in the app, the fallbacks in `useEventPlan.ts` and `useSimulation.ts` from before the simulator existed, and `LadderPanel`, which nothing used. The traffic plan's wording and its tests stay.
- The built stylesheet is byte for byte the one from before, so nothing on screen or paper should look different.
- Checked on the built site (`vite preview`) at 390 px: all six pages open, and the society demo's live run gives its saved result. No console errors. Not looked at at 1366 px.
- Left: the mock and traffic parts of `PrintPack.tsx`, because B47 has that file open (see DECISIONS).
- Not on live yet: 7fdc99f. The last box stays open until someone looks at the live site.
