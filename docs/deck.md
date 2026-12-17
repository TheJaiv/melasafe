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

Three steps: **your place, your event, your plan.**

1. Search the place; roads within 1.2 km come from the map itself. Draw gates, walls, parking and where people go, or upload a sketch and let the AI read it.
2. Say who is coming: people on foot, cars, two-wheelers, the arrival window.
3. Get the plan: how many it holds, where it crushes and when, where cars park and how many will not fit, banners, barricades, volunteer posts, a timeline. Print it, share it on WhatsApp, attach it to the permission.

For the people who come: a visitor link and QR poster (when to come, the way in, parking, where to meet if lost), and ready-made WhatsApp alerts if a gate gets packed, each tried in the simulator first.

**On the live demo slide (one line):** New since round 1: visitor page with QR, checked WhatsApp crowd alerts, Hindi papers and cards read aloud, our trained model's pick.

## 5. Demo 1: a real crush, rebuilt (back-test)

**Elphinstone Road footbridge, Mumbai, 29 Sep 2017.** Approximate reconstruction from public reports (5 m by 32 m deck, two 2.1 m exit stairs, four trains; the crowd of 3,000 is an assumption).

- Where the model puts the crush: **on the exit stairs, where it was reported**, in 8 of 8 runs, 10 to 15 minutes at crush risk.
- The permission check: the bridge holds about **150 to 200** people leaving together, against about 3,000.
- The same morning with wider stairs **and** people held on the platforms: **0 of 8** runs with a minute or more at crush risk (brief moments only, under 40 seconds in all). Either one alone was not enough.

Speaker, exact wording: "The model suggests the risk might have been lower with both precautions together." Never "would have saved lives".

**Second back-test: M. Chinnaswamy Stadium, Bengaluru, 4 June 2025** (11 died; an approximate reconstruction, with the crowd, gate rates and capacity assumed).

- With ticket checks slowing every gate, the model puts crush density at **13 of its 14 gates**. It shows the whole frontage at risk, **not which gate**, so do not present it as a gate match.
- With every gate open at full speed: 40 to 134 minutes of crush density instead of 189 to 205. The model suggests the risk might have been lower, not gone.
- On the slide: the 3 lakh run as a silent 23-second video that starts by itself and loops (`public/backtests/chinnaswamy-3-lakh.mp4`, task C19). Beside it, always: "Simulation, not footage. 3 lakh people around the stadium, with three gates open. Which three is our assumption." At this crowd size every gate reaches crush density, so never say it found where people died.

Speaker: "We rebuilt a second crush, at Chinnaswamy. There the model flags almost every gate, so we do not claim it found the right one."

## 6. Demo 2: Pushkar as a permission check

**Brahma Temple, Pushkar Mela, Kartik Purnima morning** (real roads within 1.5 km; the sanctum's 40 people a minute is our assumption). No crush is recorded at Pushkar; this is a planning example.

- Claimed: **6,700 people, most arriving within 24 minutes.** MelaSafe: the layout holds **about 1,700** (for a crowd arriving the same way).
- What sets it: at the peak about 168 people a minute reach the sanctum, which lets in 40 a minute.
- Best practical fix, checked with a full run: hold people in a pen before the entrance and let in 130 every 5 minutes: crush risk from **about 99 to 36 minutes** (the pen is sized, not simulated). Better, not safe. (Letting people in over 4 hours reaches 0, but nobody can stagger arrivals on a bath day.)
- The **permission annexure**, under NDMA's Appendix 3.2 headings: "Approve up to 1,700. A tested change (the pen) cuts time at crush risk from 99 to 36 min in a full run, but does not remove it." Plus the ambulance time at the busiest moment, and a **QR code that opens this plan** so the officer can change the crowd and run it again.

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

**The trained model runs offline.** Its pick for each demo was made on a laptop and ships as data; the app's written plan comes from gemma-4-31b-it on Adaption, with every number checked against the simulator. Table and caveats: `ai/results.md`.

**On the slide (top half): the pipeline**

- Adaption **Invent**: 999 Indian events, from temple festivals to pandals (100 credits).
- Our simulator turns them into **2,497 venues** and tries every change on each (about 16 per venue): **1,417** have a change that cuts the risk by 5% or more (1,291 to train, 126 held out).
- Adaption **Adaptive Data** restyles the advice and adds Hindi (26 credits; quality 7.0 to 8.5).
- **The simulator checks every row:** the restyle had changed the fix in **77% of rows** (1,989 of 2,582), though it was told not to. We kept only rows whose fix is the simulator's.
- Adaption **AutoScientist** fine-tunes Qwen3.5-4B on the 2,582 checked rows, English and Hindi.

**The result** (bottom half)

| Advisor (126 held-out venues, 5 random crowds each) | Its fix lowers the risk |
| --- | --- |
| Full search, about 16 runs (ceiling) | 95% |
| **Our model, Qwen3.5-4B trained on checked rows** | **84%** |
| Always widen a gate (the rule to beat) | 77% |
| Widen the narrowest gate | 58% |
| gemma-4-31b-it, general model | 56% |
| The same Qwen3.5-4B before training | 27% |

- Small print on the slide: "84% against 77% could still be chance (paired sign test p = 0.08); training took the same model from 27% to 84%."

Speaker: "A model can rewrite advice, but it cannot be trusted with the choice: Adaption's restyle changed the fix in three rows out of four, and our simulator caught every one. Trained only on checked rows, the same 4-billion-parameter model went from 27% to 84%, ahead of a 31-billion-parameter general model at 56%. Against the best simple rule the gap could still be chance, so we do not claim it beats it."

Sources: `ai/results.md`, `board/DECISIONS.md` (C04 to C08, C20, C22), `ai/README.md`.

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
