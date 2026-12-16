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

- [ ] every printed paper and the WhatsApp text in Hindi contains no English sentence (a test scans for Latin-script words, allowing names and units)
- [ ] the switch is visible without scrolling at 390 px
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors
