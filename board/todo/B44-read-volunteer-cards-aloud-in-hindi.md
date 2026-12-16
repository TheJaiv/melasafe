# B44 Read each volunteer's card aloud, in Hindi or English

- Lane: B
- Depends on: nothing
- Files: src/app/results/DayPage.tsx, src/app/printText.ts (card text), a new src/app/speak.ts
- Wanted on live by: Thu 17 Dec, 6 PM IST
- Owner:
- Started:

## Why

Volunteers at a mela often do not read a printed card. Phones already have Hindi voices, so the browser can read each card at no cost and with no server.

## What it does

- On the day page: an English / हिंदी switch, and a "Read aloud" button on each volunteer post (V1, V2, ...). It reads that post's card: place, duty, from what time to what time, and the stop-entry counts, in the chosen language, from the same text the printed cards use (`card()` in printText.ts). Do not write new wording.
- One card at a time. The button becomes "Stop" while reading. Leaving the page stops it.
- Uses `window.speechSynthesis` with a voice whose lang starts with `hi` (or `en-IN`, else any `en`). Voices load late, so listen for `voiceschanged`. If there is no Hindi voice, the Hindi button says "No Hindi voice on this device" and is disabled. Never fall back to reading Hindi with an English voice.
- Speech text: write times as spoken ("5:49 PM" stays; "→" and other symbols are dropped); numbers in Indian grouping, as on the card.
- The plan link (Share page) opens on a volunteer's phone with the same buttons. Printed volunteer cards carry a small QR to `<plan link>#day` so a volunteer can scan it and listen. Check the QR still fits on the card.

## Notes from the 16 Dec reviews

- Hindi in the quick check comes from B47 (one Hindi switch for every paper). Build the speech on the same card text; until B47 lands, the Hindi button shows only where Hindi cards exist.
- Chrome cuts off long utterances: speak one sentence at a time. iOS needs a tap before the first speech (the button is that tap). Rewrite "5/m²" and "19:20" into words before speaking. Call `cancel()` when leaving the page.

## Done when

- [ ] tests for the speech text (EN and HI) and for the voice choice, with a mocked `speechSynthesis`
- [ ] heard on desktop Chrome (Google हिन्दी), and on at least one real phone by a person (write which phone in the handoff)
- [ ] no button shows when the browser has no `speechSynthesis`
- [ ] checked on the live site; no console errors
