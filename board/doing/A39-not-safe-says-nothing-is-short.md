# A39 A "Not safe" answer must not say "Nothing is short here"

- Lane: C (a lane A file), asked for by Jaiv, Sun 13 Dec
- Depends on: B37 (entrances), A33 (the cause line)
- Files: src/sim/eventPlan.ts (the cause line), src/app/annexureText.ts (its Hindi), tests
- Owner: Jaiv (lane C agent)
- Started: Sun 09:40

## Goal

Satish Dhawan hostel, one 3 m entrance, people over an hour: the answer says "Not safe", then "Nothing is short here: entrance 1 is 3 m wide: about 246 people a minute, against 125 arriving at the peak." The two lines contradict each other.

## What the runs show (a 60 m square place, one 3 m entrance, 2,500 people over 1 hour)

| | Minutes above 5 people per m² | People waiting outside at the worst |
| --- | --- | --- |
| People leave after 5 minutes, by the same entrance | 12 | 534 |
| Nobody leaves | 4 | 275 |

- The entrance jams about 6 minutes after the rush starts, when its first people come back out.
- 246 a minute is also a ceiling. In the model a packed queue gets through a 3 m entrance at about 100 a minute (5,000 people, nobody leaves), so even arrivals alone can jam it.

So the line may only say "Nothing is short here" when the crowd is fine. No simulated number changes.

## Done when

- [ ] a test: one entrance, not safe: the line never says "Nothing is short here", and says people also leave the same way
- [ ] a test: with a separate way out, or when nobody leaves, it does not say that
- [ ] a safe or comfortable run still says "Nothing is short here"
- [ ] the Hindi annexure has the new line in Hindi
- [ ] `npm run check` passes
- [ ] seen on live

## Handoff

Just started. Next: the failing tests.

## Result
