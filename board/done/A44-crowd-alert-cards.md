# A44 Crowd alert cards from the run, each diversion checked by the simulator

- Lane: A
- Depends on: A43 (done)
- Files: src/sim/alerts.ts (new), src/sim/alerts.test.ts (new), src/sim/visitor.ts or src/app/visitorPayload.ts (add the cards to the visitor payload)
- Wanted on main by: Thu 17 Dec, 11 AM IST (B53 and D10 build on it)
- Design: docs/superpowers/specs/2026-12-16-crowd-alerts-design.md, section "Alert cards" (read it first; it decides the scope and was updated after a builder check)
- Owner: Aditya's Mac (lane A agent)
- Started: Thu 17 Dec 08:40 IST

## Why

Jaiv chose crowd alerts by WhatsApp and a live page (16 Dec). The organiser presses Send on a prepared alert; the alert must already know the place, the busy time, what each group should do, and whether the diversion is safe. This task makes those cards from the run the organiser already did.

## Steps

1. `crowdAlerts(layout, scenario, result, summary)` from the organiser's full run (it has frames): `findHotspots(result)` (src/sim/barricades.ts), tie each hotspot to its nearest gate, merge by gate, at most 3 cards, plus `full` only when `result.full` is set (Pushkar has none).
2. Card id = a slug of the gate's element id (`^[a-z0-9-]{1,24}$`, e.g. `gate-steps`), the same after any re-run of the same layout. Data, not text: gate label and point, busy window (the summary's `busy`), `notLeft: { comeAfterMin }`, `onTheWay: { useGate } | { holdAt }` (another gate that lets people in, the widest; otherwise hold at the parking area or the arrival point), `here: { leaveBy } | { stay: true }` (the nearest gate that lets people out and is not the packed one; otherwise stay and follow the volunteers).
3. Diversion check with fast runs (they have no frames, so use `metrics`): `useGate` closes the packed gate to arrivals; `holdAt` uses the holding-area change the simulator already has (`releaseBatch`, A23). `check: 'ok' | 'newCrush' | 'notChecked'`, plus crush minutes before and after. `ok` when `minutesAboveDanger` drops and `peakDensityAt` is not at a new place (more than about 20 m from the packed gate) above danger. `newCrush` names the gate nearest the new peak, and `onTheWay` becomes "follow the volunteers".
4. Add the cards and an optional `live` (event id, set by B53) to the visitor payload, compactly. Every demo's visitor link must stay under `QR_MAX_CHARS` (1,800); drop the third card first if it does not.

## Done when

- [x] tests: Pushkar gives a `gate-steps` card with `holdAt` the parking ground and `here: stay`, at the busy window the result page shows; ids are the same after a re-run with another seed
- [x] test: a two-gate layout gives `useGate` the other gate; one where the other gate is very narrow gives `newCrush`
- [x] test: Chinnaswamy (entry-only gates) gives `here: stay`
- [x] test: every demo's visitor link with cards is under 1,800 characters
- [ ] the diversion checks for one plan take under 15 s on a laptop (write the time in the handoff)
- [x] `npm run check` passes

## Handoff

Thu 17 Dec 08:50 (lane A, Aditya's Mac). Built.

- `src/sim/alerts.ts`: `crowdAlerts` (from the organiser's run, instant) and `checkAlerts` (slow: use `checkAlertsInWorker`). Card shape is in the file: flat, `use` or `hold` for "on the way", `leave` absent for "stay", `check` is ok / noGain / newCrush / notChecked, `crush` is [before, after] minutes.
- `visitorPayload` puts unchecked cards in the link by itself; pass `alerts` (checked) and `live` (event id) in its extras. `decodeVisitor` checks both fields.
- Two calls of ours beyond the design: `noGain` (no new crush, but cuts crush time by under 10%), and crowds over 20,000 are not checked (Chinnaswamy took 208 s).
- `comeAfterMin` is set only when the run shows a calm time after the crowd. On Pushkar the crush lasts to the end, so the words must not promise a time.
- Checked with a one-off script over the shown demos, not by a slow test in the pre-push hook: Pushkar `gate-steps`, hold at Parking ground, stay, busy 51 to 150, crush 98.8 to 35.1 min, **16 s** (the 15 s box stays open); Kashi 2 cards, both noGain or ok, 10 s; Chinnaswamy no "leave" lines; visitor links 920 to 1,490 characters.
- Thu 09:00: the holding check gave up ("not checked") when the safe number was faster than the crowd arrives. It now tries the slowest batches then. The example temple card checks ok (22.8 to 0.3 min).

## Result

Alert cards from the run, each diversion tried in the simulator. `npm run check` passes (773 tests). The 15 s box is open: Pushkar takes 16 s, in a worker, and the cards show at once while it runs.
