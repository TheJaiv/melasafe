# B47 One Hindi switch for every paper, without the AI

- Lane: B
- Depends on: nothing (B44 builds on it)
- Files: src/app/results/ (header), src/app/printText.ts, src/app/annexureText.ts, src/app/permissionLetterText.ts, src/app/PrintPack.tsx
- Wanted on live by: Thu 17 Dec, 4 PM IST
- Priority: see the semi-final order in DECISIONS.md
- Owner: Shrey (lane B session, Windows)
- Started: Wed 16 Dec 13:20

## Why

The quick check has no Hindi at all. The Full planner's Hindi is below the fold on Papers and needs the AI. The Hindi letter has English sentences in it (the parking and barricade lines, and the date). Hindi cards keep English labels. India's organisers and officers work in Hindi; this is the cheapest impact gain.

## The change

- An English / हिंदी switch in the results header (one switch for the whole result), in the quick check and the Full planner.
- It switches the letter, annexure, volunteer cards, banners and the WhatsApp text, all from the existing template texts. No AI call. "Write the safety plan" stays as the optional AI-written version.
- Translate the missing lines (parking, barricades, the date in Hindi), and the card labels. Numbers stay in Indian grouping.

## Done when

- [x] every printed paper and the WhatsApp text in Hindi contains no English sentence (a test scans for Latin-script words, allowing names and units)
- [x] the switch is visible without scrolling at 390 px
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Handoff

- Done: English / हिंदी switch in the results header (Results.tsx `language`/`onLanguage`), in the Full planner (App's `language`, shared with the AI plan's picker) and the quick check (Answer.tsx state). Visible at 390 px top right, next to the dark switch.
- Hindi without the AI: src/app/hindi.ts translates the planner's fixed sentences one rule per template (timeline, barricade reasons and the simulator check, duties, every Fix it change, the date). printText.ts `planLists`, `guestMessage`, `bannerPages`, `volunteerCards` and `formatEventDate` take a language; annexure and letter use them, plus Hindi assumptions and sources (numbersText.ts). The one-page plan, cards, banners and their footers have Hindi labels. A written AI plan's texts are used only when it is in the chosen language.
- Test: src/app/hindiPapers.test.ts runs Shanti Vihar and Pushkar, every paper (quick and full) in Hindi, and fails on any Latin word that is not a name, id or unit; plus every Fix it template.
- Checked in headless Edge on the dev server: switch at 1366 and 390, Hindi cards, banners and annexure printed to PDF, WhatsApp guest message in Hindi, no console errors.
- Still English in Hindi: the quick check's "result for your committee" WhatsApp text (simple.ts answerMessage, from the screen's English card and actions) and the quick check's "Not counted" note above the verdict on the printed plan (printNote). The app screens themselves stay English; the switch is for papers and messages.
- Next: check on live at 390 and 1366, tick the last box, move to done.
