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

- [ ] tests for each wording rule above
- [ ] the Siddhivinayak case in the review (open ground, 5,000) reads sensibly end to end
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors
