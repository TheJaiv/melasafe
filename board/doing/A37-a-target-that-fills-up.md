# A37 A target that fills up (stadium capacity)

- Lane: A (simulation), right after A36. An exception to the freeze (DECISIONS 17:15).
- Depends on: nothing
- Files: src/shared/types.ts (doc of the existing `capacity` field), src/sim/grid.ts, src/sim/crowd.ts, tests
- Owner: Jaiv (lane C agent, running lane A too)
- Started: Sat 21:17

## Goal

Jaiv: "in the incident stadium had limit of 40k and 2-3 lakh people came ... resimulate it". Today a target has no limit: everyone who gets inside counts as arrived, however many. A stadium holds about 34,000 to 40,000. When it is full the gates close, and everyone still coming stays outside on the roads. That is the situation that killed people at Chinnaswamy.

## Interfaces

- `LayoutElement.capacity` on a target (the field exists for parking lots, as cars): the most people it holds.
- Once that many have reached the target, its gates let nobody else in. Their cells stop passing people, and the people still arriving stay outside and keep coming, as they did on the day.
- No `capacity`: nothing changes, so every existing number stays the same.
- The metrics or warnings say when it filled ("Stadium full at 15:42").

## Done when

- [ ] a test: a target with capacity 100 and 300 arrivals has exactly 100 inside and the rest outside the gates
- [ ] unset capacity gives exactly the same result as before
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
