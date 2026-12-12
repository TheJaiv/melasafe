# MelaSafe: 3-minute video script (draft)

For the humans to record. Follows the demo story in `board/DECISIONS.md` (09:45). Narration is about 420 words, which fits 3 minutes at a calm pace. Screen directions are in brackets.

**Before recording:**
- Open each demo once so its runs are cached; Fix it on Pushkar takes a minute or two on a laptop.
- Check that the live site shows the latest build. Vercel has been rate-limiting deploys, so check the commit status first.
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

## 0:55 to 1:55: Pushkar, as a permission check

[Front page, "See an example plan". The Pushkar plan opens: the verdict in red at the top.]

**Narration:** "Now a planning example: the Brahma Temple at the Pushkar Mela, on the real roads around it. The organiser expects 6,700 people over two hours. MelaSafe says this layout holds about 1,600 to 1,700 in that time, and says why: at the peak about 168 people a minute reach the sanctum, which lets in about 40 a minute. That rate is our assumption, and you can change it."

[Open "How we got this" for two seconds, then close it.]

**Narration:** "Every number opens to its arithmetic and its sources."

[Make it safer. Show the fix list, then Check and compare on "Let people in over 4 hours". Side-by-side maps play together.]

**Narration:** "Make it safer tries changes and checks each one with a full run. Letting people in over four hours, in steady waves, takes the time at crush risk from about 99 minutes to none. Holding people in a pen and letting 130 in every five minutes brings it to about 40."

[Back to Plan. Print and share, then Permission annexure. Show the printed pages scrolling.]

**Narration:** "Then print the annexure for the permission, under the headings of NDMA's own plan template. What MelaSafe cannot know, like medical and fire cover, is left for the organiser to fill."

## 1:55 to 2:30: it works small too

[/demos, Shanti Vihar society. The plan opens: "Tight", with "82 cars find no parking".]

**Narration:** "It works for a housing society too. 920 guests is fine for this lawn. The cars are the problem: 82 will not find a space, and Parking A is full by 7:20."

[Print plan, then banners, then the WhatsApp message and the arrival slots with Copy message.]

**Narration:** "The secretary gets a one-page plan with the map, banners with arrows, volunteer cards, a message for guests, and a time slot for each group."

## 2:30 to 2:50: the AI, honestly measured

[The Adaption results table from `ai/results.md`, full screen.]

**Narration:** "We used Adaption to invent 2,497 events, ran each through the simulator, and trained an advisor on the fixes that worked. On 126 venues it never saw, we measure how often its fix makes the place safer, against simple rules like always widening a gate." [Say the advisor's number here once C08 is in `ai/results.md`. If it is not, say only the baselines.]

## 2:50 to 3:00: close

[Front page with the live link.]

**Narration:** "MelaSafe. Check the crowd before you sign the permission."
