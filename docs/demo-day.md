# Demo Day pack (20 Dec): 5 minutes live, 3 minutes of questions

Draft. The team rehearses it once and changes what does not sound like them. Numbers are the live site's on 17 Dec; read them off the screen if they differ.

## Before the slot

- One laptop, plugged in, on a phone hotspot (not the venue Wi-Fi). A second phone with the Pushkar visitor page open.
- Tabs open and loaded, in this order: [Pushkar](https://melasafe-woad.vercel.app/plan?demo=pushkar) on Result, a second Pushkar tab on Make it safer with the pen already compared, a third on On the day with "If it gets crowded" open (the alerts need about 20 s the first time), [Elphinstone](https://melasafe-woad.vercel.app/plan?demo=backtest-elphinstone), and the deck.
- Poster QR for the visitor page printed or on a slide.
- A recorded clip of each part on the desktop, in case the network fails.
- Never press "Write the safety plan" live, and never start "Search again" on stage (about 47 s of nothing).

## The 5 minutes

| Time | Do | Say |
| --- | --- | --- |
| 0:00 | Slide 2 | "The permission says one number. The crowd brings another. The officer who signs has no way to test it." |
| 0:30 | Pushkar, Result | "6,700 claimed. The place holds about 1,700. Crush risk at the sanctum from 5:51. The sanctum letting in 40 a minute is our assumption, and you can change it." |
| 1:30 | Make it safer, compare | "Hold people in a pen, let 130 in every five minutes: 99 minutes of crush risk become 36. Better, still not safe, and the app says so." |
| 2:30 | Papers: annexure, then a Hindi volunteer card read aloud | "This goes to the officer. These go to the volunteers, who are in place by 4:30." |
| 3:15 | Visitor page on the phone (scan the QR) | "Visitors get when to come, the way in, parking, and where to meet if lost. No app to install." |
| 3:45 | On the day, "If it gets crowded", Send on WhatsApp | "A volunteer reports a crowd. One tap, and each group gets its own instruction. The advice was tried in the simulator first: 99 minutes down to 38." |
| 4:15 | Elphinstone | "A real crush, rebuilt. The model puts it on the stairs, where it was reported." |
| 4:45 | Last slide | "Check the crowd before you sign the permission." |

Say "the organiser sends it on WhatsApp". Do not say the visitor page updates by itself: it does not yet.

## The questions we expect

**How accurate is it?**
It is a planning aid. Free walking speed matches lab data; in dense crowds our walkers are too fast, and our gates pass 26 to 46% fewer people than experiments. So queues at gates are overstated and packed areas clear too soon. All of it is on [/validation](https://melasafe-woad.vercel.app/validation).

**Have you shown it to an SDM or the police?**
No. We built it from public reports and the NDMA crowd guide. The first thing we would do next is sit with one approving officer and one pandal committee.

**Where does 40 a minute come from?**
It is our assumption for darshan. It decides the Pushkar number, which is why it is printed beside the result and can be edited. A temple would give us its measured rate.

**If it says safe and something goes wrong, who is liable?**
It never says an event is certified safe. It flags risky spots with a range and its assumptions. The officer's inspection and signature stay as they are.

**Why not CCTV?**
CCTV sees the crowd on the day. This is for the weeks before, when the permission can still be changed: the number, the gates, the parking, the arrival times. A recurring mela with no camera budget still gets a plan.

**Why not Pathfinder or other simulation software?**
Those are good tools for engineers with building drawings; Pathfinder [lists](https://www.thunderheadeng.com/pathfinder/licensing) at US$2,640 per licence per year. An SDM or a committee secretary has neither the drawings nor the engineer. Ours takes a map tap or a paper sketch and writes the papers they already have to file.

**What does the AI do?**
The simulator finds the risk and computes every number. The AI writes the plan in Hindi or English, reads a photo of a paper plan, and, in our Adaption work, a small model trained on 2,582 simulator-checked examples picks a first fix: it lowers the risk in 84% of runs on venues it never saw, against 77% for "always widen a gate". That gap could still be chance (p = 0.08), so we do not claim it beats the rule.

**What is the business, and does it scale?**
The simulation runs in the user's browser and the map data is free, so one more event costs almost nothing. The way in is one officer asking for the plan link with the application; then every organiser in that area uses it. Paid tiers would be for authorities: applications, conditions and the after-event record.
