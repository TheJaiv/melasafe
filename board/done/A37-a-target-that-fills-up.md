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

- [x] a test: a target with capacity 100 and 300 arrivals has exactly 100 inside and the rest outside the gates
- [x] unset capacity gives exactly the same result as before
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

A target's `capacity` is the most people it holds. With 100 places and 300 arrivals, exactly 100 get in and 200 stay outside the gate (none in the yard between). Every demo is byte-identical with no capacity set, compared as for A36.

- Targets that touch and have the same label are one place, and it holds the largest capacity written on its parts. Chinnaswamy's stadium is 280 rectangles with one label: it comes out as one place with all 14 gates leading into it, whether 35,000 is written on one rectangle or on all of them. Do not split the number between them.
- The gates shut when the people inside, plus those already past the gate, reach the capacity. A gate that also leads to a place with room stays open. With no gate, people stop at the edge.
- People who got in stay to the end (no leaving after 5 minutes), so Chinnaswamy's "had no way through" warning goes.
- `SimResult.full` says when and how many were still outside, and a warning says it in words: "Inside the stadium grounds was full (5,000 people) at 3:23 PM. 15,000 people were still outside at the end." (a check with 20,000 people and 5,000 places). The plan's timeline says to shut the gates, and no longer "Everyone is in".
- Limits: with several places, people still walk to the nearest one even when it is full. The editor has no field for it yet.
