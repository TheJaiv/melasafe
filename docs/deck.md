# MelaSafe: deck text (draft for the 10-slide template)

Draft for the humans to paste into the official template. One section per slide: a title, what goes on the slide, and a line for the speaker. Every number has its source in `docs/need-research.md`, `docs/backtest.md`, `ai/results.md` or `board/DECISIONS.md`. Check each figure against the live site before recording, since numbers on `main` can change.

Pitch, in one line (DECISIONS 09:45): **Check the crowd before you sign the permission.**

---

## 1. Title

**MelaSafe: check the crowd before you sign the permission**

- A planning aid for events of 5,000 to 50,000 people: melas, temple festivals, pandals, society events.
- Live: https://melasafe-woad.vercel.app/
- Team names, Rack It Up 2026.

Speaker: "MelaSafe tells the officer who signs an event permission how many people the place can actually hold, before the day."

## 2. The problem: the permission says one number, the crowd brings another

- **Hathras, 2024:** permission sought for about 80,000; 2.5 to 3 lakh came; nobody inspected the venue first; 121 died (ThePrint, judicial panel).
- **Varanasi, 2016:** permission for 3,000; about 50,000 came; 24 died on the Rajghat bridge (Scroll).
- 3,074 stampede deaths in India from 2001 to 2022 (NCRB, via Factly); about 79% at religious gatherings (IJDRR 2013).

Speaker: "Again and again the inquiry finds the same gap: the crowd in the permission is not the crowd that came, and nobody could test the claim against the venue."

## 3. Who needs it, and what they have today

- The officers who approve events (SDMs, police) and the organisers who apply. They have no tool to test a claimed crowd and no budget for consultants.
- NDMA's guide already asks for capacity from worships per hour and holding-area size, and gives a plan template for approving authorities (Appendix 3.2).
- Mega-events buy simulation (Kumbh 2025: about 2,750 CCTV cameras; Nashik 2027 plans an "AI sandbox"). Recurring events of 5,000 to 50,000 get nothing.

Speaker: "NDMA tells them what to work out. MelaSafe works it out."

## 4. What MelaSafe does

Three steps on one screen: **your place, your event, your plan.**

1. Search the place; roads within 1.2 km come from the map itself. Draw gates, walls, parking and where people go, or upload a sketch and let the AI read it.
2. Say who is coming: people on foot, cars, two-wheelers, the arrival window.
3. Get the plan: how many it holds, where it crushes and when, where cars park and how many will not fit, banners, barricades, volunteer posts, a timeline. Print it, share it on WhatsApp, attach it to the permission.

## 5. Demo 1: a real crush, rebuilt (back-test)

**Elphinstone Road footbridge, Mumbai, 29 Sep 2017.** Approximate reconstruction from public reports (5 m by 32 m deck, two 2.1 m exit stairs, four trains; the crowd of 3,000 is an assumption).

- Where the model puts the crush: **on the exit stairs, where it was reported**, in 8 of 8 runs, 10 to 15 minutes at crush risk.
- The permission check: the bridge holds about **160** people leaving together, against about 3,000.
- The same morning with wider stairs **and** people held on the platforms: **0 of 8** runs at crush risk. Either one alone was not enough.

Speaker, exact wording: "The model suggests the risk might have been lower with both precautions together." Never "would have saved lives".

## 6. Demo 2: Pushkar as a permission check

**Brahma Temple, Pushkar Mela, Kartik Purnima morning** (real roads within 1.5 km; the sanctum's 40 people a minute is our assumption). No crush is recorded at Pushkar; this is a planning example.

- Claimed: **6,700 people arriving over 2 hours.** MelaSafe: the layout holds **about 1,600 to 1,700** in that time.
- What sets it: at the peak about 168 people a minute reach the sanctum, which lets in 40 a minute.
- Fixes, each checked with a full run:
  - let people in over 4 hours in steady waves: crush risk from **about 99 minutes to 0**;
  - hold people in a pen before the entrance and let in 130 every 5 minutes: **about 99 to 40 minutes** (the pen is sized, not simulated).
- Then print the **permission annexure**, under NDMA's Appendix 3.2 headings.

## 7. It works small too: a housing society

**Shanti Vihar, New Year evening** (made-up society, 920 guests, 120 cars).

- Holds about 3,400 to 3,700: the crowd is fine. The problem is the cars: **82 cars find no parking**; Parking A is full at 7:20 PM.
- Print pack: one-page plan with map, banners with arrows, volunteer cards, a WhatsApp message for guests, and **arrival slots** for each group.

## 8. How it works, and why you can check it

- A crowd simulation (people per 1 m cell, walking speed falls with density) and a traffic simulation on real roads, run in the browser.
- Every number on screen opens to **"How we got this"**: the arithmetic, the assumptions (editable), the sources.
- Answers are **ranges** over 8 runs (different random crowds, 20% fewer or more people), never one exact figure.
- Checked against lab data on **/validation**: free walking speed matches Weidmann (1.34 m/s); our gates pass 26 to 46% fewer people per metre than experiments, so the model is cautious at gates.

## 9. Adaption: teaching an advisor which fix works

- 2,497 invented venues and events (made with Adaption), each run through the simulator's full search for the best fix; 1,417 kept (1,291 to train, 126 held out).
- Proof number on the 126 held-out venues (does the advisor's fix lower the risk score?):

| Advisor | Works | Clearly works (5%+) |
| --- | --- | --- |
| Full search (ceiling) | 100% | 100% |
| Always widen a gate | 75% | 59% |
| Widen the narrowest gate | 62% | 37% |
| Our trained advisor | *fill in from `ai/results.md` when C08 lands* | |

- Honest caveat: widening a gate is the best fix in 65% of rows because our gates are slow, so "always widen a gate" is the baseline to beat.

## 10. Limits and what is next

- **Limits:** a planning aid, not a certificate. It does not fill hazard analysis, medical and fire cover, or the police command chain; the annexure leaves them to the organiser. Flat ground only. The sanctum and gate rates are assumptions you can change.
- **Next:** ghats and approach-road parking for melas; a version for permission officers that compares many applications; Hindi throughout; more back-tests as inquiry reports are published.
- Live link and repo.

Speaker: "Check the crowd before you sign the permission."
