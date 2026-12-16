# A19 Stagger arrivals (Fix it for demand)

- Lane: A (simulation), with small changes in B (app) and C (advisor prompt)
- Depends on: A14
- Files: src/sim/fixit.ts, src/sim/fixit.test.ts; shared: src/shared/types.ts (optional field and one kind only); B: src/app/useFixIt.ts, src/app/FixPanel.tsx, src/app/fixCompare.ts, App.tsx "use this" handler; C: ai/build_rows.py (allowed kinds list)
- Owner: Aditya (lane A agent, MacBook; claim not pushed yet, waiting for Aditya's OK to commit)
- Started: Sat 08:50 IST

## Goal

On Pushkar, A13 found that the layout cannot fix the sanctum crush: 60% of arrivals land in a 24 minute window and the sanctum holds 84 m2. Real venues cut this by limiting and spreading demand (Sabarimala slots and virtual queue, Vaishno Devi registration, Kumbh holding areas). Fix it should be able to say: "release people in waves", and the full run should show whether that is safer.

## Interfaces

- Add `'stagger-arrivals'` to `FixKind` and an optional `scenario?: Scenario` to `FixResult` (new fields are optional, nothing is renamed).
- New candidate in `candidateFixes`: needs the scenario, so `findBestFixes` adds it itself. Params: `{ window: <minutes>, mode: 'normal' }`. Spread the same people evenly over a window sized from A14's `safeLimit`: window = expectedPeople / (safe people per dwell) x dwell, capped at 2x the original arrival window. Description example: "Let people in over 3 hours, in steady waves, instead of a 24 minute rush".
- `findBestFixes` runs the changed scenario for this candidate and returns it in `FixResult.scenario`.
- B: "Use this" sets both the layout and the scenario. The compare run uses `fix.scenario ?? scenario`.
- B (`verdict`): for a stagger fix, time to clear is allowed to rise by the extra window, so judge on crush minutes and peak only.
- C: add `stagger-arrivals` to FIX_KINDS in `ai/build_rows.py`. Rows made before this change just do not have the kind.

## Done when

- [x] test: applying the fix keeps the people count and spreads arrivals over the new window
- [x] test: on the Pushkar demo the stagger fix passes the Safer rule (crush minutes fall at least 10%)
- [x] the app shows the fix, checks it with a full run and applies layout and scenario together (clicked through on the Pushkar demo, Sat 09:10; lane B has not looked at my small edits yet)
- [x] `npm run check` passes (44 files, 381 tests, Sat 08:55)

## Notes

- A14 comes first because the window comes from the safe limit.
- Holding areas are not simulated (too big for the hackathon, about a day). A17 suggests a queue pen or holding area in the plan as advice, not as a verified fix, and the plan must not call it "verified safer".
- Tell lane B and C in DECISIONS.md when the shared type changes, as the rows and the compare screen depend on it.

## Handoff

Done (all uncommitted in the working tree, not pushed: waiting for Aditya's OK):
- src/shared/types.ts: `'stagger-arrivals'` in FixKind, optional `FixResult.scenario`.
- src/sim/fixit.ts: `staggerFix(layout, scenario)`, `applyStagger(scenario, fix)`, and `findBestFixes` adds the candidate when the baseline has any minute at crush risk. Window = planned window x (expected people / safe limit), capped at 2x, rounded up to 5 min; mode becomes 'normal'; duration grows by the extra window. Exported from src/sim/index.ts.
- Lane B bits (small): useFixIt.verify runs `fix.scenario ?? scenario`; FixPanel passes `(layout, scenario)` to onUse and "Use this plan"; App.tsx onUse sets the scenario; `verdict(before, after, rule, extraClearMin)` does not count the added window as slower; test in fixCompare.test.ts.
- Lane C: `stagger-arrivals` line added to FIX_KINDS in ai/build_rows.py.
Next step: tell lane B and C in DECISIONS.md (shared type changed, three small lane B edits, one lane C line).
Gotcha: on Pushkar, merely switching the rush to 'normal' over the same 120 min is WORSE (crush 99 to 140 min, fast run); it needs the longer window (180 min: 0 crush, peak 4.2; 240 min: 0 crush, peak 3.7).

## Result
On Pushkar, Fix it now offers "Let people in over 4 hours, in steady waves, instead of a 24 minute rush" (window capped at 2x the planned 2 h). Full run: peak 8 (model limit) to 3.6 people/m2, time at crush risk 99 to 0 min, shown as Safer; "Use this plan" sets the scenario to normal, 0 to 240 min, 270 min run. It is not a holding-area simulation: it is the same people let in evenly. 381 tests pass.
