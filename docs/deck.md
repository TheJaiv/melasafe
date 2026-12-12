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
- The same morning with wider stairs **and** people held on the platforms: **0 of 8** runs with a minute or more at crush risk (brief moments only, under 40 seconds in all). Either one alone was not enough.

Speaker, exact wording: "The model suggests the risk might have been lower with both precautions together." Never "would have saved lives".

## 6. Demo 2: Pushkar as a permission check

**Brahma Temple, Pushkar Mela, Kartik Purnima morning** (real roads within 1.5 km; the sanctum's 40 people a minute is our assumption). No crush is recorded at Pushkar; this is a planning example.

- Claimed: **6,700 people, most arriving within 24 minutes.** MelaSafe: the layout holds **about 1,600 to 1,700** in the same time.
- What sets it: at the peak about 168 people a minute reach the sanctum, which lets in 40 a minute.
- Best practical fix, checked with a full run: hold people in a pen before the entrance and let in 130 every 5 minutes: crush risk from **about 99 to 40 minutes** (the pen is sized, not simulated). Better, not safe. (Letting people in over 4 hours reaches 0, but nobody can stagger arrivals on a bath day.)
- The **permission annexure**, under NDMA's Appendix 3.2 headings: "No tested change makes 6,700 people safe. Approve up to 1,600 to 1,700." Plus the ambulance time at the busiest moment, and a **QR code that opens this plan** so the officer can change the crowd and run it again.

## 7. It works small too: a housing society

**Shanti Vihar, New Year evening** (made-up society, 920 guests, 120 cars).

- Holds about 3,400 to 3,700: the crowd is fine. The problem is the cars: **82 cars find no parking**; Parking A is full at 7:20 PM.
- Print pack: one-page plan with map, banners with arrows, volunteer cards, a WhatsApp message for guests, and **arrival slots** for each group.

## 8. How it works, and why you can check it

- A crowd simulation (people per 1 m cell, walking speed falls with density) and a traffic simulation on real roads, run in the browser.
- Every number on screen opens to **"How we got this"**: the arithmetic, the assumptions (editable), the sources.
- Answers are **ranges** over 8 runs (different random crowds, 20% fewer or more people), never one exact figure.
- Checked against lab data on **/validation**: free walking speed matches Weidmann (1.34 m/s); our gates pass 26 to 46% fewer people per metre than experiments, so the model is cautious at gates.

## 9. Adaption: a data pipeline the simulator checks

**Use version A** (C08 landed Sat 14:36: our model's fix works in 81% of held-out venues, against 75% for the rule; `ai/results.md`). Version B stays below in case a re-run changes it. Never say the trained model is in the product: the app's safety plan comes from gemma-4-31b-it on Adaption, with every number checked against the simulator.

**On the slide, both versions (top half): the pipeline**

- Adaption **Invent**: 999 Indian events, from temple festivals to pandals (100 credits).
- Our simulator turns them into **2,497 venues** and tries every change on each (about 16 per venue): **1,417** have a change that cuts the risk by 5% or more (1,291 to train, 126 held out).
- Adaption **Adaptive Data** restyles the advice and adds Hindi (26 credits; quality 7.0 to 8.5).
- **The simulator checks every row:** the restyle had changed the fix in **77% of rows** (1,989 of 2,582), though it was told not to. We kept only rows whose fix is the simulator's.
- Adaption **AutoScientist** fine-tunes Qwen3.5-4B on the 2,582 checked rows, English and Hindi.

**Version A: our model beats the 75% rule** (bottom half)

| Advisor (126 held-out venues) | Its fix lowers the risk |
| --- | --- |
| Full search, about 16 runs (ceiling) | 100% |
| **Our model, Qwen3.5-4B trained on checked rows** | **81%** |
| Always widen a gate (the rule to beat) | 75% |
| gemma-4-31b-it, general model | 58% |
| The same Qwen3.5-4B before training | 27% |

- Its first choice is the simulator's own best change in **52%** of venues (gemma: 22%).
- Small print on the slide: "81% against 75% on 126 venues could still be chance (paired sign test p = 0.2); training took the same model from 27% to 81%."

Speaker: "A model can rewrite advice, but it cannot be trusted with the choice: Adaption's restyle changed the fix in three rows out of four, and our simulator caught every one. Trained only on checked rows, the same 4-billion-parameter model went from 27% to 81%: its change makes a venue it has never seen safer four times out of five, ahead of a 31-billion-parameter general model at 58%, and level with or a little ahead of the best simple rule. It is a research result, not yet in the app."

**Version B: our model does not beat the 75% rule** (bottom half)

| Advisor (126 held-out venues) | Its fix lowers the risk |
| --- | --- |
| Full search, about 16 runs (ceiling) | 100% |
| Always widen a gate | 75% |
| Widen the narrowest gate | 62% |
| gemma-4-31b-it, general model | 58% |
| Our model, Qwen3.5-4B trained on checked rows | 81% |

- What it shows: a general 31-billion-parameter model does worse than a one-line rule, so advice on a venue has to be checked against a simulation of that venue. That is why every number in MelaSafe comes from the simulator, not from a model.
- Next: more varied training rows once our gates pass people at lab rates (widen-gate is the best fix in 65% of rows today), and preference training (DPO) once we have the 12,000 simulator-ranked pairs it needs.

Speaker: "We used Adaption for the whole pipeline: invented events, restyled and translated advice, and a fine-tuned model. The most useful thing it showed us: Adaption's restyle changed the fix in three rows out of four, and our simulator caught every one. Our small trained model does not beat a simple rule yet, and neither does a 31-billion-parameter general model. That is the case for checking every piece of advice against the venue itself, which is what MelaSafe does."

Sources: `ai/results.md` (the table, per fix kind), `board/DECISIONS.md` (C04, C05c, C06, C07, C08 entries), `ai/README.md`.

## 10. Limits and roadmap

- **Limits:** a planning aid, not a certificate. It does not fill hazard analysis, medical and fire cover, or the police command chain; the annexure leaves them to the organiser. Flat ground only. The sanctum and gate rates are assumptions you can change.
- **Roadmap, ranked by value to the people who use it** (from `docs/roadmap.md`):
  1. **Application exchange between organiser and officer:** submit, comment, set conditions, revise, approve, every version kept. The plan link and QR code on the annexure are the first step, and they work today.
  2. **Turnout record after the day:** the real count, incidents and the measured darshan rate, so next year the officer sees each organiser's claimed crowd against the actual one.
  3. **Saved venues that improve every year:** measured widths and rates, so next year's plan takes minutes.
  4. **Procession routes, token and pass quotas per slot, and the police duty chart.**
- **What we will not build:** a "safe" badge or automatic approval (no officer hands over the signature), a chatbot over the plan (it invents numbers), or an app for devotees (WhatsApp is the channel).
- **Why it gets used:** one officer who asks for "annexure plus link" makes every organiser in that area use it, every year.
- Live link and repo.

Speaker: "Next is the exchange itself: the organiser submits, the officer sets conditions, and after the day the real count goes back in, so every venue gets more accurate each year. Check the crowd before you sign the permission."
