# B23 The first screens say the right thing

- Lane: B (app), first, by Sat 13:30
- Depends on: nothing
- Files: src/app/MapView.tsx, src/app/printText.ts, src/app/plan.ts, src/app/PrintPack.tsx, src/app/scenario.ts, src/app/eventPlanView.ts, src/app/Home.tsx, src/demos/demos.ts, tests
- Owner:
- Started:

## Goal

The third review's first 60 seconds: the page sells a parking and banner planner; the first demo card, the Mumbai bridge, says it is "a made-up venue"; a WhatsApp message tells train passengers there is no parking. Every text a judge reads on the first screens must match the pitch, "check the crowd before you sign the permission".

## Interfaces

- **Back-test maps:** replace "Plan view: this is a made-up venue, so the real map is hidden" with wording per demo, e.g. "Rebuilt from public reports and drawn as a plan, so the street map is hidden". Only Shanti Vihar is made up.
- **Everyone-leaves runs and back-tests:** no guest message, no arrival slots, no banners "for people walking in", and no volunteer "stop entry" duty. Use exit wording instead, e.g. "keep the stairs moving; stop people stopping on the landing".
- **Guest messages:** never send guests to a gate the plan flags for crush risk (Kashi sends everyone to the north-west gate, which is flagged). Pick the gate with the lowest peak density, or name two gates.
- **Mode labels:**
  - Kashi's record day must not be called "Normal day". Rename the modes to "Steady arrivals", "Sudden rush" and "Everyone leaves", or similar.
  - Back-tests must not say "arriving over 0 min": say "everyone leaving at once".
  - A rush must not hide behind "arriving over 2 hours": say "most arriving within 24 minutes" (use the run's own numbers).
- **Front page:** the first line and "What you get" lead with how many people the place can safely hold, checked before the permission is signed, then the permission annexure, then the plan (parking, banners, print pack).

## Done when

- [ ] every demo card's map, plan, print pack and annexure read with no contradiction (list what you changed in Result)
- [ ] the front page leads with the safe limit and the permission
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
