# C18 Chinnaswamy again: arrivals mainly from the two metro stations, and gate spreading

- Lane: C, after C17; Sunday morning at the latest, before D07
- Depends on: A36 (gate spreading), A37 (a target that fills up)
- Files: scripts/backtest-chinnaswamy/scenario.json and build_layout.py (arrival shares), src/demos/chinnaswamy.layout.json, src/shared/backtestChinnaswamy.ts, public/backtests/*.svg, src/validation/ValidationPage.tsx (numbers come from backtestChinnaswamy.ts), src/demos/demos.ts (card text), docs/backtest-chinnaswamy.md
- Owner: Jaiv (lane C agent), the whole task (Shrey released it)
  Taken over by Aditya's session at Sat 22:20 (Jaiv's session hit its usage limit)
- Started: Sat 22:02

## Goal

Jaiv, on the Chinnaswamy demo: "people are not coming fromsoudha side manily from two metro stations one at north and one th south east". The back-test used the brief's assumed shares: Cubbon Park metro 35%, the Vidhana Soudha side 30%, MG Road metro 20%, Queen's Circle 10%, Cubbon Road east 5%.

## Interfaces

- **New shares (ASSUMED, Jaiv's call):** Cubbon Park metro 45%, MG Road metro 40%, Queen's Circle 5%, Vidhana Soudha side 5%, Cubbon Road east 5%. Look for a source on how people came that day (for example BMRCL's ridership on 4 June 2025, or reports of crowded Cubbon Park and MG Road stations) and cite it in the doc. If you find none, say the shares are Jaiv's local knowledge.
- **Shares in the layout:** with A35's `share` field if it has landed; otherwise repeat the spawn points (9 north metro, 8 MG Road metro, 1 each for the rest).
- **Turn on `spreadToFreeGates`** (A36) in the Chinnaswamy scenario.
- **Re-run all three setups**, 3 seeds each (scripts/backtest-chinnaswamy). Update backtestChinnaswamy.ts, both maps, the /validation text, the card text and the doc from the new numbers.
- **Add the reported-crowd setup (Jaiv: "in the incident stadium had limit of 40k and 2-3 lakh people came(confirm it) and resimulate it so it will give u real resuts that link road completly blocked wher epople died"):**
  - Confirmed: about 2 to 3 lakh gathered outside, per Deccan Herald (https://www.deccanherald.com/amp/story/india/karnataka/stampede-panel-says-no-to-big-events-at-chinnaswamy-stadium-3643027). Capacity is about 34,000 to 40,000: ESPNcricinfo says 40,000 (https://www.espncricinfo.com/wi/content/ground/57897.html), Wikipedia 33,800 (https://en.wikipedia.org/wiki/M._Chinnaswamy_Stadium).
  - Run 2 lakh and 3 lakh people, 14:00 to 17:30, with the stadium as a target of capacity 35,000 (A37) and gate spreading on, 3 seeds each. Use the ticket-checks gates and the reported "only three gates opened" setup.
  - These runs are big: about 5 to 8 times the 40,000 run. Run them in Node (scripts/backtest-chinnaswamy) with frames every 60 s, one or two at a time.
  - The browser card stays at 40,000 unless a 2-lakh run fits in a browser in under about 3 minutes; say which in the doc.
  - Report what the model shows on Link Road (Gates 17 to 21, where 4 died) and on Queen's Road (Gates 1, 6, 7). Do not decide the answer in advance. Do not tune anything to make Link Road block. If it does not block, that is the result.
- Keep the old run's per-gate result in the doc as "before", so the change is visible.
- Report honestly whether the match to the reported gates got better or worse. Do not tune the shares or the spreading to hit the death locations.
- The demo card must still match /validation (same layout and scenario, checked as before).

## Done when

- [x] /validation, the card and docs/backtest-chinnaswamy.md show the new numbers, with the old run kept as "before"
- [x] DECISIONS has the new per-gate result for the deck
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- **22:30, Aditya's session: the 40,000 results are published** (/validation, the card, both maps, the doc with "before" kept, DECISIONS). Re-running slow-checks 40000 2025 on the current engine gave identical numbers.
  - **22:56: all six 2 lakh runs are done and in `results/`. Next: the six 3 lakh runs (going, about 30 to 45 minutes), then add both crowd sizes to docs/backtest-chinnaswamy.md (replace the "not in yet" line) and DECISIONS, Link Road and Queen's Road side by side, and move C18 to done.** The files name different `engine` commits because commits landed during the batch; `src/sim` did not change.
  - The demo card matches /validation: src/demos/chinnaswamy.layout.json with `chinnaswamyDay` and the app's settings gives the same crush minutes (203.8), 5,000 left outside, and the same minutes at all 14 gates.
- **Left: only the 2 and 3 lakh runs.** A second copy of the 12 runs started on Aditya's MacBook at 22:26, two at a time, in the `melasafe-c` worktree (`scripts/backtest-chinnaswamy/results/`, log in the session scratchpad). Jaiv's copy below is still a valid source: use whichever finishes first. Then add them to docs/backtest-chinnaswamy.md and DECISIONS; the card and /validation stay at 40,000.
  - If the MacBook restarts: in `melasafe-c/scripts/backtest-chinnaswamy` run `python3 -I build_layout.py` (needs numpy), then `npx tsx run.ts <setup> <people> <seed>` for setups slow-checks and three-open, people 200000 and 300000, seeds 2025 to 2027, two at a time (about 0.6 GB and 7 to 11 minutes a 2 lakh run). Do not pull engine changes into that worktree while the batch runs; before publishing, check all 12 files name one `engine`, or show the engine did not change.

- **22:12, stopped because the session's usage limit was reached. Inputs are on main; the 40,000 runs are done and committed; the 2 and 3 lakh runs are still going on Jaiv's MacBook.**
- They run without an agent in `/private/tmp/claude-501/s/006950982784/scratchpad/c18runs` (a clone; a reboot may clear it). 12 runs, about 5 to 25 minutes each, four at a time. Progress: `progress.txt` there. If the Mac slept or restarted, run `all.sh` there again: it skips finished runs. Keep the Mac plugged in and awake.
- "Blocked" was fixed before the first run: a 10 m stretch of road, full width, at 5 or more people per m² on average. Do not change it after seeing results.
- Three things changed at once against `results/before.json`: the shares, the spreading and the 35,000 capacity. `slow-checks-nearest-40000-2025.json` has the new shares and capacity without spreading, to tell them apart.
- Shares: no station counts were found. Hans India (5 Jun 2025) has the record 9.6 lakh metro day, and Cubbon Park and Vidhana Soudha stations shut from 4:30 PM. A search summary says BMRCL named Vidhana Soudha among the busiest stations, while our new shares give that side 5%: say so in the doc, and that the split is Jaiv's local knowledge.
- Minutes at crush density within 25 m of each gate, people outside only, lowest to highest of 3 runs (40,000 people, then +20% and -20%); gates not listed had none:
  - slow-checks: G1 77 to 173.5, G2 67.5 to 134, G3 65 to 128, G4 66 to 126, G5 62.5 to 127, G6 66 to 128, G7 108.5 to 132, G8 110.5 to 198, G9 177 to 205, G17 0 to 106, G19 0 to 45, G20 18 to 76.5, G21 180 to 204. Queen's Road blocked 0 to 0 min; Link Road blocked 109 to 182.5 min.
  - all-open: G1 0 to 115, G2 0 to 102, G3 0 to 96, G4 0 to 90, G5 0 to 89, G6 0 to 85.5, G7 0 to 99, G8 3.5 to 129.5, G9 35.5 to 134, G17 0 to 90.5, G19 0 to 94.5, G20 0 to 95.5, G21 37 to 133.5. Queen's Road blocked 0 to 0 min; Link Road blocked 2.5 to 110.5 min.
  - three-open: G1 5 to 102, G2 46.5 to 132.5, G3 19.5 to 125.5, G7 57 to 133.5, G8 48 to 132.5, G9 0 to 17.5, G17 0 to 4, G18 10 to 122, G19 0 to 34.5, G20 0 to 11.5. Queen's Road blocked 0 to 40 min; Link Road blocked 0 to 103 min.

- **Sun 00:45, coordinator:** the 2 and 3 lakh results are all in `results/` (the 3 lakh ones from Jaiv's MacBook; its 2 lakh runs match the committed ones exactly). Left, and wanted on the live site by Jaiv:
  - on /validation, under the 40,000 result, a "At the crowd that came: 2 and 3 lakh" part: when the stadium fills, how many are still outside, and how long and how much of Link Road and Queen's Road is blocked, for both setups, plus one 3 lakh map drawn like the others;
  - the same numbers in docs/backtest-chinnaswamy.md, and one line on the demo card pointing to /validation (the card keeps running 40,000);
  - the honest lines: at this crowd both roads jam, so it does not pick out one gate; the shares are local knowledge; density stops at 8 per m²;
  - then move C18 to done.

## Result

All 22 runs are in `scripts/backtest-chinnaswamy/results/`, and a test checks that the numbers on /validation are theirs. 40,000 people: see the 22:30 line in DECISIONS (Aditya). At 2 and 3 lakh, 3 runs each, the stadium taking 35,000:

- **Three gates open (2, 7, 18):** Link Road blocked somewhere for 139 to 144 and 178 to 181 minutes, and from end to end (230 m) at the worst moment; Queen's Road for 129 to 132 and 170 to 173, and from end to end (190 m) at the worst.
- **Ticket checks at every gate:** Link Road blocked at one 10 m stretch (201 to 205 and 203 to 205 min); Queen's Road somewhere for 131 to 132 and 152 to 156, end to end at the worst.
- All 14 gates reach crush density in all 12 runs, so this shows what that crowd does to the streets and is no test of the model.
- The 2 lakh runs were made on two Macs and agree exactly. Files that name engine 4605639 were made before A38, the others after it; A38 changes nothing without walkways. (4605639 is feb3d23 on main, before a rebase.)
- The card stays at 40,000: a 2 lakh run takes 4 to 11 minutes without drawing anything.
