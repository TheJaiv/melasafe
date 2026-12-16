# B48 Clearer verdict words and fix list

- Lane: B
- Depends on: nothing
- Files: src/app/results/findings.ts, src/app/MakeSafer.tsx, src/app/results/MorePage.tsx
- Wanted on live by: Thu 17 Dec, 4 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner: Aditya (lane B session, MacBook)
- Started: Wed 16 Dec 14:38 IST

## From the 16 Dec review

- "Tight" shows beside "holds 5,600 to 6,200" for 5,000 people, with no reason given. Say why: e.g. "Tight: parking 82 cars short" or "Fits, but crowded 6:56 to 7:21".
- "If more come" says 1.5× (7,500) is "Fine", above the 6,200 safe limit. Mark every crowd above the safe number as "over the safe number".
- "People in the same time" is unclear: "people at once".
- Make it safer: a fix rated "under 1% lower" is in the top three. Hide fixes under 10%. Say results as "Crush time 99 → 3 min (quick estimate)", not "risk score".
- A "Tight" result says "nothing to fix": offer what would make it Fine.
- The quick check offers only "let in fewer people": offer the staggered entry and the holding pen too (they exist in the Full planner).

## Done when

- [x] tests for each wording rule above
- [x] the Siddhivinayak case in the review (open ground, 5,000) reads sensibly end to end
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Result

A Tight result says why, "If more come" no longer says Fine for a crowd that is Tight or over the safe number, fixes are listed in minutes at crush risk with the ones under 10% left out, and the quick check offers more than fewer people. No file in src/sim changed, so no demo result was made again, only the card lines.

- **Tight by crowding** gets its own change: the same people arriving evenly, checked by a full run. "Fine with this change" is said only when that run meets the plan's own rule. Tight by parking says how many cars it is short of.
- **The quick check** offers the staggered entry whenever the crowd is over the safe number. The holding pen comes up only where the place lets people in slowly (a queue rate was given): that is the Full planner's own rule.
- Not as the task says: "people at once" (see DECISIONS).
- Siddhivinayak Temple, 5,000 people, open ground, on the dev site at 375 and 1366 px: "Everyone fits, but it gets crowded, 6:55 to 7:13 PM", holds about 6,700 to 8,200; the suggested change checked Fine (3.7 to 1.9 people per m²). Society and Pushkar looked at too (1366 px). No console errors.
- Not on live yet: c6945cc. The last box stays open until someone looks at the live site.
