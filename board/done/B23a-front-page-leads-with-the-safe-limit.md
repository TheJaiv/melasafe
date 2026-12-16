# B23a The front page leads with the safe limit and the permission

- Lane: B (app), split from B23, by Sat 13:30
- Depends on: nothing
- Files: src/app/Home.tsx, src/app/home.css, src/app/Shell.tsx (tagline), scripts/home-figure.ts (new), public/home/ (two SVGs)
- Owner: Aditya's UI session (cross-lane, with Shrey's OK)
- Started: Sat 12:00

## Goal

A judge's first 60 seconds: "check the crowd before you sign the permission". The first line and "What you get" lead with how many people the place can safely hold, then the permission annexure, then the plan (parking, banners, print pack). The crush map of a real demo is shown as the proof.

## Done when

- [x] the front page leads with the safe limit and the permission
- [x] a real demo's numbers and crush map are on it, matching scripts/demo-numbers.ts
- [x] reads well at 375 px
- [x] `npm run check` passes

## Handoff

## Result

The front page leads with the permission check and shows Pushkar at 6,700 (99 min at crush risk) beside 1,600 (none), drawn from the simulator by `npx tsx scripts/home-figure.ts`. Re-run it and edit the text in Home.tsx if the engine or the demo changes. The tool's side panel now has the same tagline.
