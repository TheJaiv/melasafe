# B43 "Our trained model suggests" in Make it safer, on the demos

- Lane: B
- Depends on: C20 (src/demos/trainedPicks.json). Build against a hand-made sample file until it lands.
- Files: src/app/results/ (the Make it safer page), src/app/MakeSafer.tsx, src/demos/
- Wanted on live by: Thu 17 Dec, 6 PM IST
- Owner: Jaiv (lane C agent, MacBook), from lane C: its tasks for today are done
- Started: Wed 16 Dec 14:20 IST

## What the judge sees

On a demo's Make it safer page, above the other changes, one row:

> **Our trained model suggests:** Widen Gate 2 from 4 m to 16 m. [Check this]
> Qwen3.5-4B, trained with Adaption on 2,582 examples the simulator checked. Picked ahead of time on a laptop; the simulator checks it now. Its picks lowered the risk on 81% of 126 venues it had never seen. (How we tested: link to ai/results.md on GitHub)

- "Check this" uses the same side-by-side compare and full run as the other changes, with the same Safer / Not safer wording. If the run says it does not help, show that plainly. Never hide a pick because it lost.
- `valid: false`: "Our trained model's suggestion does not fit this layout" and no button.
- On the user's own place (not a demo), show no row. In How we know, one line: "Our trained model runs on a laptop, so it can only suggest changes for the example events."
- Keep to the current look: neutral, left-aligned, no colour block or badge. "Our trained model" is plain bold text.

## Notes from the 16 Dec code review

- The check must apply the pick with `applyFix` (the layout-change path that ai/eval_fixes.ts uses), not the event-fix path: the model only picks layout changes.
- Show the row only while the layout and scenario still match the pick's hash; once the user edits the demo, hide it.
- The pick on Pushkar will probably not help (see C20). Show that plainly. The video and Demo Day will use the demo where it does help.

## Done when

- [ ] the row shows on every demo with a pick, at 390 and 1366 px, light and dark, and its check runs
- [ ] a test checks that the row's text and fix come from trainedPicks.json, and that a missing or invalid entry shows no button
- [ ] checked on the live site (not only the dev server); no console errors
