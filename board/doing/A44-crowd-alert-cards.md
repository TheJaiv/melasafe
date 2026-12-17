# A44 Crowd alert cards from the run, each diversion checked by the simulator

- Lane: A
- Depends on: A43 (done)
- Files: src/sim/alerts.ts (new), src/sim/alerts.test.ts (new), src/sim/visitor.ts or src/app/visitorPayload.ts (add the cards to the visitor payload)
- Wanted on main by: Thu 17 Dec, 11 AM IST (B53 and D10 build on it)
- Design: docs/superpowers/specs/2026-12-16-crowd-alerts-design.md, section "Alert cards" (read it first; it decides the scope and was updated after a builder check)
- Owner: Aditya's Mac (lane A agent)
- Started: Thu 17 Dec 09:00 IST

## Why

Jaiv chose crowd alerts by WhatsApp and a live page (16 Dec). The organiser presses Send on a prepared alert; the alert must already know the place, the busy time, what each group should do, and whether the diversion is safe. This task makes those cards from the run the organiser already did.

## Steps

1. `crowdAlerts(layout, scenario, result, summary)` from the organiser's full run (it has frames): `findHotspots(result)` (src/sim/barricades.ts), tie each hotspot to its nearest gate, merge by gate, at most 3 cards, plus `full` only when `result.full` is set (Pushkar has none).
2. Card id = a slug of the gate's element id (`^[a-z0-9-]{1,24}$`, e.g. `gate-steps`), the same after any re-run of the same layout. Data, not text: gate label and point, busy window (the summary's `busy`), `notLeft: { comeAfterMin }`, `onTheWay: { useGate } | { holdAt }` (another gate that lets people in, the widest; otherwise hold at the parking area or the arrival point), `here: { leaveBy } | { stay: true }` (the nearest gate that lets people out and is not the packed one; otherwise stay and follow the volunteers).
3. Diversion check with fast runs (they have no frames, so use `metrics`): `useGate` closes the packed gate to arrivals; `holdAt` uses the holding-area change the simulator already has (`releaseBatch`, A23). `check: 'ok' | 'newCrush' | 'notChecked'`, plus crush minutes before and after. `ok` when `minutesAboveDanger` drops and `peakDensityAt` is not at a new place (more than about 20 m from the packed gate) above danger. `newCrush` names the gate nearest the new peak, and `onTheWay` becomes "follow the volunteers".
4. Add the cards and an optional `live` (event id, set by B53) to the visitor payload, compactly. Every demo's visitor link must stay under `QR_MAX_CHARS` (1,800); drop the third card first if it does not.

## Done when

- [ ] tests: Pushkar gives a `gate-steps` card with `holdAt` the parking ground and `here: stay`, at the busy window the result page shows; ids are the same after a re-run with another seed
- [ ] test: a two-gate layout gives `useGate` the other gate; one where the other gate is very narrow gives `newCrush`
- [ ] test: Chinnaswamy (entry-only gates) gives `here: stay`
- [ ] test: every demo's visitor link with cards is under 1,800 characters
- [ ] the diversion checks for one plan take under 15 s on a laptop (write the time in the handoff)
- [ ] `npm run check` passes

## Handoff

