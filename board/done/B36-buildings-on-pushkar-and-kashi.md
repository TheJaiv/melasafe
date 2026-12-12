# B36 Buildings block walking on the Pushkar and Kashi demos too

- Lane: B (either lane B session), **top priority now**, before B29 and D07. An exception to the freeze (DECISIONS 21:25).
- Depends on: B30 (done), A36 (done)
- Files: public/venues/pushkar.buildings.json and kashi.buildings.json (new, baked), src/app/exampleVenue.ts, src/demos/kashiVishwanath.ts, src/demos/demos.ts, public/home/*.svg, src/app/Home.tsx, README.md, and every file listed below
- Owner: Shrey (lane B session, Windows)
- Started: Sat 22:05

## Goal

Jaiv, on the live Pushkar demo: "it didnt work in live". People walk straight through the restaurants and houses around the Brahma Temple. B30 left the demos out so their numbers would not move. That was the coordinator's call, and it was wrong: Pushkar is the first demo a judge opens, and people walking through buildings there undoes the fix.

## Interfaces

- **Bake the buildings:** use tileBuildings.ts once for Pushkar and Kashi Vishwanath, and save the outlines inside each walk area as static JSON next to pushkar.roads.json. The demos then never depend on live tiles, and the same seed always gives the same numbers.
- **Merge them** into the demo layouts with `withBuildings`, with the B30 rule: never over a target, parking, gate, arrival point or drop-off.
- **Turn on `spreadToFreeGates`** (A36) for both demos, so they behave like a user's own plan and are measured only once.
- **Check first:** every arrival point still reaches the temple, with no "no way through" warning, and nobody crosses a building (look at a full run). If a lane is blocked because the map outline covers it, trim that outline in the baked file and say so in its note.
- **Re-measure** with scripts/demo-numbers.ts (safe limit, crush minutes, ranges, fixes, the holding pen before and after), then update every place that quotes the old numbers: README.md, docs/deck.md, docs/MelaSafe-deck.pptx, docs/video-script.md, src/app/Home.tsx and public/home/pushkar-claimed.svg and pushkar-safe.svg (new pictures from the new run), the demo card text, and tests that pin numbers (numbersText, eventPlanFixture, annexureText, verdictCard, barricadeCheck, fixit.search). Write old and new numbers side by side in DECISIONS.
- If the story changes (for example the holding pen no longer helps), say so in DECISIONS before editing the deck, so Jaiv can decide.
- The back-tests and Shanti Vihar stay as they are.

## Done when

- [ ] on live, the Pushkar and Kashi runs show nobody walking through a building (a screenshot of each in the Result)
- [x] the new numbers are in DECISIONS and in every file above
- [x] `npm run check` passes (the pre-push hook ran it on the push of this card)

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

Done Sun 00:10 (Shrey's lane B session).

- Baked buildings: `src/demos/pushkar.buildings.json` (120, 107 block walking) and `kashi.buildings.json` (6, 3 block), merged by `src/demos/demoBuildings.ts`; in `src/demos`, not `public/venues`, so tests and scripts can import them. Both demos use `spreadToFreeGates`.
- Checked on the dev server: people follow the streets round the buildings at Pushkar, and round the Gyanvapi building at Kashi; no drawing or "no way through" warning.
- New numbers, old beside new, in DECISIONS (2026-12-13 00:10). The story holds: the holding pen takes crush risk from 99 to about 35 minutes (was 40). Kashi safe range is now 2,600 to 2,900. Pushkar plan: 16 volunteers at 5 posts.
- Updated README, docs/deck.md, docs/video-script.md, docs/kashi-vishwanath.md, docs/MelaSafe-deck.pptx (new screenshots), Home.tsx PUSHKAR block, public/home/*.svg, docs/pushkar-crowds.gif.
- Volunteer posts are never named after a map building (`nearestLabel`, and `nameNear` in lane A's eventPlan.ts); test in `src/demos/demoBuildings.test.ts`. No pinned-number test needed a change.
- Live screenshots: not on live yet (see the commit below); the first box stays open until the live branch has it.
