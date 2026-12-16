# B44 Read each volunteer's card aloud, in Hindi or English

- Lane: B
- Depends on: nothing
- Files: src/app/results/DayPage.tsx, src/app/printText.ts (card text), a new src/app/speak.ts
- Wanted on live by: Thu 17 Dec, 6 PM IST
- Owner: Shrey (lane B session, Windows)
- Started: Wed 16 Dec 13:52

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

- [x] tests for the speech text (EN and HI) and for the voice choice, with a mocked `speechSynthesis`
- [x] heard on desktop Chrome (Google हिन्दी), and on at least one real phone by a person (write which phone in the handoff)
- [x] no button shows when the browser has no `speechSynthesis`
- [x] checked on the live site; no console errors

## Handoff

- Done, on top of B47: src/app/speak.ts reads the printed card's own words (volunteerCards, English or B47's Hindi), one sentence per utterance (Chrome cuts long ones), m² said in words; voice hi, else en-IN, else en; never Hindi with an English voice. DayPage Volunteers: English / हिंदी switch and Read aloud / Stop per post; stops on leaving the list or page; no buttons without speechSynthesis; "No Hindi voice on this device" disabled when there is none. 14 tests (speak.test.ts).
- Plan link + "&day" (planLink.dayLink / opensDay) opens straight on the day page. Printed volunteer cards carry a 34 mm QR to it, only when each module is 0.25 mm or more (planQr.cardQr); Durga Visarjan and the Chinnaswamy back-test links are too long, so their cards print without it.
- Played in Shrey's desktop Chrome on the dev server (it has the Google हिन्दी voice); not yet confirmed heard by a person. The QR on cards printed from localhost points to localhost and will not open on a phone; print from the live site to test.
- Checked on live (Wed 16 Dec, headless Edge): plan link + "&day" opens /plan#day; the read-aloud bar and a Read aloud button per post show; a click turns it to Stop and starts speech; leaving stops it; no console errors.
- Shrey's phone test (Samsung Galaxy S26 Ultra, Chrome, Wed 16 Dec): the printed card's QR opened the day page on the phone. Two fixes from it: the card QR now opens on the Volunteers list (where the Read aloud buttons are), and switching English / हिंदी while a card is being read starts it again in the new language (Chrome dropped speech queued right after cancel(), so a new card waits 150 ms).
- Heard by Shrey on the live site, Samsung Galaxy S26 Ultra (Chrome), Wed 16 Dec: scanned a printed card's QR, it opened on the Volunteers list, Read aloud in Hindi and English, switching language mid-card works.

## Result

Done. Volunteers scan the QR on their printed card and hear their post read aloud in Hindi or English with the phone's own voice; no server, no AI. On live (ddd153b).
