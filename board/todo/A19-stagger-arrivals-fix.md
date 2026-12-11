# A19 Stagger arrivals (Fix it for demand)

- Lane: A (simulation), with small changes in B (app) and C (advisor prompt)
- Depends on: A14
- Files: src/sim/fixit.ts, src/sim/fixit.test.ts; shared: src/shared/types.ts (optional field and one kind only); B: src/app/useFixIt.ts, src/app/FixPanel.tsx, src/app/fixCompare.ts, App.tsx "use this" handler; C: ai/build_rows.py (allowed kinds list)
- Owner:
- Started:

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

- [ ] test: applying the fix keeps the people count and spreads arrivals over the new window
- [ ] test: on the Pushkar demo the stagger fix passes the Safer rule (crush minutes fall at least 10%)
- [ ] the app shows the fix, checks it with a full run and applies layout and scenario together (lane B agent confirms)
- [ ] `npm run check` passes

## Notes

- A14 comes first because the window comes from the safe limit.
- Holding areas are not simulated (too big for the hackathon, about a day). A17 suggests a queue pen or holding area in the plan as advice, not as a verified fix, and the plan must not call it "verified safer".
- Tell lane B and C in DECISIONS.md when the shared type changes, as the rows and the compare screen depend on it.

## Handoff

(Update every 30 minutes and before stopping.)

## Result
