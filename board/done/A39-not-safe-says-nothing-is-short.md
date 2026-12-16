# A39 A "Not safe" answer must not say "Nothing is short here"

- Lane: C (a lane A file), asked for by Jaiv, Sun 13 Dec
- Depends on: B37 (entrances), A33 (the cause line)
- Files: src/sim/eventPlan.ts (the cause line), src/app/annexureText.ts (its Hindi), tests
- Owner: Jaiv (lane C agent)
- Started: Sun 09:40

## Goal

Satish Dhawan hostel, one 3 m entrance, 5,000 people over 2 hours: the answer says "Not safe", then "Nothing is short here: entrance 1 is 3 m wide: about 246 people a minute, against 125 arriving at the peak." The two lines contradict each other.

## What the runs show (a 60 m square place, one 3 m entrance, 2,500 people over 1 hour)

| | Minutes above 5 people per m² | People waiting outside at the worst |
| --- | --- | --- |
| People leave after 5 minutes, by the same entrance | 12 | 534 |
| Nobody leaves | 4 | 275 |

- The entrance jams about 6 minutes after the rush starts, when its first people come back out.
- 246 a minute is also a ceiling. In the model a packed queue gets through a 3 m entrance at about 100 a minute (5,000 people, nobody leaves), so even arrivals alone can jam it.

So the line may only say "Nothing is short here" when the crowd is fine. No simulated number changes.

## Done when

- [x] a test: one entrance, not safe: the line counts both directions ("against 280 at the peak: 140 arriving and 140 leaving the same way") and never says "Nothing is short here"
- [x] a test: when both directions together still fit, it names the busiest spot and its density instead of a shortage
- [x] a test: with a separate way out, or when nobody leaves, it counts only those arriving
- [x] a safe run still says "Nothing is short here", and the A33 tests still pass
- [x] the Hindi annexure has each new line in Hindi
- [x] `npm run check` passes (598 tests)
- [x] seen on live: /check and the printed page

## Handoff

Only the wording changes, in `limitBecause` (src/sim/eventPlan.ts), `busiestBothWays` (src/sim/flow.ts) and the Hindi (src/app/annexureText.ts). `fb64295` was the first version ("people also leave the same way", with no count); the count came after the lead's note.

- Both directions are counted only for a crowd that is not fine, in a walled place with no exit of its own where people do leave. People leave 5 minutes after they come, the model's own figure, and no faster than a queue inside lets them.
- The general example (`exampleTemple`) and two Elphinstone variants had the same contradiction, and now name the busiest spot. Pushkar, the society party and the Elphinstone back-test keep their lines word for word. The Chinnaswamy line was not re-run.

## Result

On live since Sun 10:05, build `0a01dd6`. The hostel (5,000 people, one 3 m entrance) says "Not safe", then "about 246 people a minute (the Green Guide rate), against 250 at the peak: 125 arriving and 125 leaving the same way". The one-page plan (242 mm, one A4 page) and the annexure say the same. The Hindi line is checked by tests, not on live.
