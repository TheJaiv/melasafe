# D06 Conditions and the ambulance time in the annexure (F2)

- Lane: D. If no lane D agent claims it by Sat 13:00, lane B takes it after B24.
- Depends on: B22, A23, A25; A29 when it lands
- Files: src/app/annexureText.ts, src/app/annexureText.test.ts, src/app/Annexure.tsx
- Owner: Shrey (lane B agent; no lane D claim by 13:00, as the card says)
- Started: Sat 13:05

## Goal

The officer is deciding. Give them a recommendation they can copy into the permission: what crowd to approve, and on what conditions, each condition backed by a full run.

## Interfaces

- Under the annexure's recommendations or conditions heading (follow NDMA Appendix 3.2's own heading):
  - "Approve up to [safe range] as planned, or [claimed crowd] with these conditions:" then each fix from Make it safer that passed the Safer rule, with its full-run numbers (minutes at crush risk before and after, as ranges), plus the parking cap and the volunteer posts.
  - If no tested change makes the claimed crowd safe: "No tested change makes [claimed crowd] safe. Approve up to [safe range]."
- Under the emergency access heading: A25's ambulance time ("An ambulance from [road] to the venue at the busiest moment: about N min; on a free road, M min").
- Once A29 lands, one line from the ladder.
- Never write conditions MelaSafe did not test.

## Done when

- [x] Pushkar's and Kashi Vishwanath's annexures print conditions and the ambulance time (checked in the browser, below)
- [x] tests (`annexureText.test.ts`, 5 new); `npm run check` passes (pre-push hook)

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

Done (Shrey's lane B agent, Sat 13:10). In `annexureText.ts` (`AnnexureExtra`), English and Hindi:
- **Section 9, "Recommendation from MelaSafe's runs (the officer decides)"**, above the approval lines: safe plan, "Approve N as planned, with these conditions" plus the parking cap and volunteer posts; a fix checked in full in Make it safer that passes the Safer rule and leaves no minute at crush risk, "Approve up to [range] as planned, or N with these conditions:", the fix with its before and after minutes, parking cap, volunteers; a fix that passes but leaves risk, "Approve up to [range]. A tested change ... cuts time at crush risk from X to Y min in a full run, but does not remove it."; otherwise "No tested change makes N safe. Approve up to [range]." Only the fix checked in full counts; a fix that failed the Safer rule is never named. The numbers are that one full run, not ranges (a range per fix would need several full runs per fix).
- **5.7 Access for ambulances** (removed from the 'others' line): A25's ambulance from the named road at the busiest moment, "about N min; on a free road, M min", or "did not reach the venue ... in the run".
- A29's ladder line was already in 1.4 (lane A).
- Browser: Kashi, "No tested change makes 8,200 people safe. Approve up to 2,400 to 2,700." and the ambulance did not reach the venue at 6:00 PM. Pushkar, the ambulance from Pushkar Merta Highway takes about 4 min (4 on a free road); after checking the holding pen in full, "cuts time at crush risk from 99 to 40 min in a full run, but does not remove it".
