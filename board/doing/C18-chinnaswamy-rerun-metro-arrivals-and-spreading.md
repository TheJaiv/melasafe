# C18 Chinnaswamy again: arrivals mainly from the two metro stations, and gate spreading

- Lane: C, after C17; Sunday morning at the latest, before D07
- Depends on: A36 (gate spreading), A37 (a target that fills up)
- Files: scripts/backtest-chinnaswamy/scenario.json and build_layout.py (arrival shares), src/demos/chinnaswamy.layout.json, src/shared/backtestChinnaswamy.ts, public/backtests/*.svg, src/validation/ValidationPage.tsx (numbers come from backtestChinnaswamy.ts), src/demos/demos.ts (card text), docs/backtest-chinnaswamy.md
- Owner: Shrey (lane B session, Windows), at Shrey's request; parts needing A36/A37 wait for them to land
- Started: Sat 20:56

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

- [ ] /validation, the card and docs/backtest-chinnaswamy.md show the new numbers, with the old run kept as "before"
- [ ] DECISIONS has the new per-gate result for the deck
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
