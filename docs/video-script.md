# MelaSafe: 3-minute video script (draft)

For the humans to record. Follows the demo story in `board/DECISIONS.md` (09:45, and the video notes at 11:50 and 12:22). Narration is about 450 words, which fits 3 minutes at a steady pace. Screen directions are in brackets. Updated Sat 13:40 for B23, B24, D06 and A29, and at 14:45 for C08.

**Before recording:**
- Open each demo once so its runs are cached; Fix it on Pushkar takes a minute or two on a laptop, and "If more come" a few more.
- Check that the live site shows the latest build. It deploys from the `live` branch, which moves to `main` at most once every 30 minutes, so a new commit can take that long to show.
- Re-check the numbers with `npx tsx scripts/demo-numbers.ts` if the engine changed after Sat 13:40.
- Never call Pushkar a crush site: none is recorded there.

---

## 0:00 to 0:20: the problem

[Black screen, white text, one line at a time.]

> Hathras, 2024. Permission was sought for 80,000 people. Two and a half to three lakh came. 121 died.
>
> Varanasi, 2016. Permission for 3,000. About 50,000 came. 24 died.

**Narration:** "Inquiry after inquiry finds the same thing. The crowd in the permission was not the crowd that came, and the officer who signed it had no way to test the number against the place. MelaSafe is that test."

## 0:20 to 0:55: a real crush, rebuilt

[/demos, first card: Elphinstone Road footbridge. Press Open and run. Let the crowd animation play on the bridge; pause when the stairs turn red.]

**Narration:** "This is the Elphinstone Road footbridge in Mumbai, 2017, rebuilt from public reports: a five-metre deck, two exit stairs, four trains arriving together. We never told the model where it went wrong. It puts the crush on the exit stairs, where it happened, in every one of eight runs."

[Open the third back-test card: wider stairs and people held on the platforms. Show the plan with no red.]

**Narration:** "With wider stairs and people held on the platforms, none of the eight runs reaches crush risk. The model suggests the risk might have been lower with both precautions together. Neither alone was enough."

[/validation, "Back-test 2", the Chinnaswamy map, 8 seconds. Cut this block if the video runs over 3:00.]

**Narration:** "We also rebuilt the 2025 Chinnaswamy Stadium crush. There the model flags almost every gate: it puts the whole frontage at risk, but it cannot say which gate, and we say so."

## 0:55 to 1:55: Pushkar, as a permission check

[Front page, "See an example plan". The Pushkar plan opens: the verdict in red at the top.]

**Narration:** "Now a planning example: the Brahma Temple at the Pushkar Mela, on the real roads around it. The organiser expects 6,700 people, most arriving within 24 minutes. MelaSafe says this layout holds about 1,600 to 1,700 in the same time, and says why: at the peak about 168 people a minute reach the sanctum, which lets in about 40 a minute. That rate is our assumption, and you can change it."

[Open "How we got this" for two seconds, then close it.]

**Narration:** "Every number opens to its arithmetic and its sources."

[Make it safer. Show the fix list, then Check and compare on "Hold people in a pen ... let in 130 every 5 minutes". Side-by-side maps play together. Do not lead with "Let people in over 4 hours": nobody can stagger arrivals on a bath day (DECISIONS 11:50).]

**Narration:** "Make it safer tries changes and checks each one with a full run. Holding people in a pen and letting 130 in every five minutes cuts the time at crush risk from about 99 minutes to about 35. Better, not safe."

[Back to Plan. Print and share, then Permission annexure. Scroll to section 9, the recommendation, then 5.7, the ambulance, then the QR code at the top.]

**Narration:** "So the annexure says it plainly: approve up to 1,600 to 1,700; the change we tested lowers the risk, but does not remove it. It gives the ambulance time at the busiest moment, under the headings of NDMA's own plan template. And the QR code opens this exact plan, so the officer can change the crowd and run it again."

## 1:55 to 2:30: it works small too

[/demos, Shanti Vihar society. The plan opens: "Tight", with "82 cars find no parking".]

**Narration:** "It works for a housing society too. 920 guests is fine for this lawn. The cars are the problem: 82 will not find a space, and Parking A is full by 7:20."

[Show "If more come" under the verdict: no run reaches crush risk at 1, 1.5, 2 or 3 times the guests.]

**Narration:** "And if three times as many turn up, the lawn still holds: no run reaches crush risk."

[Print plan, then banners, then the WhatsApp message and the arrival slots with Copy message.]

**Narration:** "The secretary gets a one-page plan with the map, banners with arrows, volunteer cards, a message for guests, and a time slot for each group."

## 2:30 to 2:50: the AI, honestly measured

[Deck slide 9, version A: the table from `ai/results.md`, full screen.]

**Narration:** "We used Adaption to invent 999 Indian events, which our simulator turned into about 2,500 venues, and trained a small model only on fixes the simulator had checked. On 126 venues it never saw, training took it from 27% to 81%: its change makes the place safer four times out of five, ahead of a 31-billion-parameter general model at 58%. It is a research result, not yet in the app."

[Keep the slide's small print on screen: 81% against the 75% rule could still be chance (p = 0.2). Do not say it beats the rule.]

## 2:50 to 3:00: close

[Front page with the live link.]

**Narration:** "MelaSafe. Check the crowd before you sign the permission."
