# C18 Chinnaswamy again: arrivals mainly from the two metro stations, and gate spreading

- Lane: C, after C17; Sunday morning at the latest, before D07
- Depends on: A36 (gate spreading)
- Files: scripts/backtest-chinnaswamy/scenario.json and build_layout.py (arrival shares), src/demos/chinnaswamy.layout.json, src/shared/backtestChinnaswamy.ts, public/backtests/*.svg, src/validation/ValidationPage.tsx (numbers come from backtestChinnaswamy.ts), src/demos/demos.ts (card text), docs/backtest-chinnaswamy.md
- Owner:
- Started:

## Goal

Jaiv, on the Chinnaswamy demo: "people are not coming fromsoudha side manily from two metro stations one at north and one th south east". The back-test used the brief's assumed shares: Cubbon Park metro 35%, the Vidhana Soudha side 30%, MG Road metro 20%, Queen's Circle 10%, Cubbon Road east 5%.

## Interfaces

- **New shares (ASSUMED, Jaiv's call):** Cubbon Park metro 45%, MG Road metro 40%, Queen's Circle 5%, Vidhana Soudha side 5%, Cubbon Road east 5%. Look for a source on how people came that day (for example BMRCL's ridership on 4 June 2025, or reports of crowded Cubbon Park and MG Road stations) and cite it in the doc. If you find none, say the shares are Jaiv's local knowledge.
- **Shares in the layout:** with A35's `share` field if it has landed; otherwise repeat the spawn points (9 north metro, 8 MG Road metro, 1 each for the rest).
- **Turn on `spreadToFreeGates`** (A36) in the Chinnaswamy scenario.
- **Re-run all three setups**, 3 seeds each (scripts/backtest-chinnaswamy). Update backtestChinnaswamy.ts, both maps, the /validation text, the card text and the doc from the new numbers.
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
