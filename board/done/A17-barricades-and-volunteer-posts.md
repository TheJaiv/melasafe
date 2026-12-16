# A17 Barricades and volunteer posts

- Lane: A (simulation)
- Depends on: A16
- Files: src/sim/barricades.ts (new), src/sim/barricades.test.ts (new), src/sim/index.ts
- Owner: Aditya (lane A agent, MacBook)
- Started: Sat 00:55 IST

## Goal

Say where barricades go and why, and where volunteers or guards stand and what each one does.

## Interfaces

- Consumes: `walkRoute` (A16), `result.frames` from a full run.
- Produces: `planBarricades(layout: Layout, result: SimResult, fix?: Fix): PlanBarricade[]` and `planPosts(layout: Layout, result: SimResult, signs: PlanSign[], barricades: PlanBarricade[]): PlanPost[]`.
- **Hotspots:** 2 m cells where density is at least `DENSITY_AMBER` for 2 minutes or more in total, clustered within 10 m.
- **Barricades** (at most 10, ids B1, B2, ...):
  - `split`: a gate with role `both` and a hotspot within 15 m gets a line through its middle, at right angles to the gate, 10 m on each side. Reason: "Keeps people coming in apart from people leaving".
  - `queue`: a hotspot within 20 m in front of the target gets two parallel lines 1.2 m apart, 15 m long, leading to it. Reason: "Queue line so people wait in single file instead of pushing at the front".
  - `crossing`: where a walk route crosses a road whose peak `roadLoad` is above 0.3, a line along each road edge for 10 m on both sides of a 4 m gap. Reason: "Brings people to one crossing point where a volunteer stops cars".
  - `block`: if `fix` is `add-barrier`, its barrier, with the fix description as the reason.
- **Posts** (ids V1, V2, ...): every gate a route uses (2 people: "Keep the gate clear; stop entry if people stand still inside"); every lot entrance (1 person: "Direct cars; when full, close it and send cars to <next lot>"); every crossing barricade (2 people: "Stop cars while people cross"); the 2 worst hotspots not already covered within 15 m (2 people: "Keep people moving; if it gets packed, tell the gate to pause entry"). Merge posts within 10 m and add up their people.

## Done when

- [x] test: a layout with a busy `both` gate gets a `split` barricade and a post at that gate
- [x] test: a walk route across a busy road gets a `crossing` barricade and a 2-person post
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
planBarricades and planPosts in src/sim/barricades.ts (8 tests); also exports findHotspots. npm run check passes (251 tests).
