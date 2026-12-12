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

- [ ] Pushkar's and Kashi Vishwanath's annexures print conditions and the ambulance time
- [ ] tests; `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
