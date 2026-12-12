# B23 The first screens say the right thing

- Lane: B (app), first, by Sat 13:30
- Depends on: nothing
- Files: src/app/MapView.tsx, src/app/printText.ts, src/app/plan.ts, src/app/PrintPack.tsx, src/app/scenario.ts, src/app/eventPlanView.ts, src/demos/demos.ts, tests
- Owner: Shrey (lane B agent)
- Started: Sat 12:22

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
- **Front page:** done in B23a (Aditya, with Shrey's OK, Sat 12:10). `src/app/Home.tsx` quotes Pushkar as "arriving over 2 hours", "99 minutes" and "05:52"; if you change the rush wording here, change that line too. The tagline in `src/app/Shell.tsx` changed to match.

## Done when

- [x] every demo card's map, plan, print pack and annexure read with no contradiction (list what you changed in Result): checked in a fresh headless browser on Kashi, Elphinstone, Shanti Vihar, the example temple and Pushkar, no console errors
- [x] `npm run check` passes (app tests 220/220; full check in the pre-push hook)

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

Done (Shrey's lane B agent, Sat 12:55). New `src/app/firstScreens.ts` (+ test):
- **Map note per demo** (`Demo.planNote`, `MapView note`): back-tests say "Rebuilt from public reports and drawn as a plan, so the street map is hidden"; only Shanti Vihar says made-up; the example temple and generated venues say what they are. /demos labels the back-tests "Back-test, rebuilt from public reports".
- **Everyone-leaves runs and back-tests:** no guest message (print pack and `eventPlanTexts`), no arrival slots, no banners for people walking in, gate and hotspot duties say "keep the way out clear and moving; stop people stopping in the gateway" / "on landings and in doorways", and the crush item says "hold people back and let them out in batches" (`forExitRun` in `useEventPlan`).
- **Guest gate:** never the gate nearest a crush-risk peak while another gate is left (`guestGates`, `flaggedGate`, also in `plan.ts`). Kashi now says "Please come in by the Ganga Dwar side gate". Also fixed "the ganga Dwar" capitals. Limit: a guest message written by /api/advise (lane C) is not changed.
- **Mode labels:** "Steady arrivals", "Sudden rush", "Everyone leaves (at once)". A rush reads "6,700 people, most arriving within 24 minutes" (60% of a rush arrive in the middle fifth of the window, `arrivalTimes` in `src/sim/crowd.ts`), in the verdict, the plan details, the annexure (English and Hindi) and the /demos cards; back-tests say "leaving at once", never "arriving over 0 min". `src/app/Home.tsx`'s holds line changed to match.
