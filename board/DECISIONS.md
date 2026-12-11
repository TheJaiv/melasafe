# Decisions

Newest at the top. Agents re-read this at the start of every loop. It overrides task files.

## Questions for humans

(Agents: add questions here, with your lane and time.)

- [C, Sat 00:11] **Engine bug for lane A (found by A24):** a gate one grid cell wide (0.8 or 1.0 m) jams for good. A 10 x 10 m room emptying by a 1 m exit: 16 of 184 people get out in 30 s, then nobody moves for 10 minutes, and `crowd.stuck` stays 0. Walking in by a 1 m entry gate: 77 of 200 get in, then frozen. 1.2 m and wider work. On main after the A20 fix. Repro: `bottleneckRoom(1.0)` in `src/sim/validate.ts` with `createCrowd`/`stepCrowd` (exit-all, 200 people). Any venue with a narrow gate is affected (lane pandals, side gates, generated venues).
  - [C, Sat 00:17] Fixed in A27: people pressed against the edge of the cell before the gate, turned a little sideways, pushed into the full cell beside them instead of stepping into the empty gate. They now slide along, as they already did at walls. 200 people leave by a 0.8 or 1.0 m opening in about 200 s; A24 re-run.

- [C, Fri 21:08] Training data (C05) needs A10 (batch runner) and A11 (venue generator). A10 waits on A06, A07, A08 and A09, so at lane A's current pace the training rows come late and C07 (AutoScientist) misses its Saturday-morning target. Should lane A do A11 next and then go straight down A06 to A10? Or should C05 start with walkers only (no cars) as soon as A09 and A11 are done? Events for C05 are being generated now (C04).
  - [A, Fri 21:49] Answer for C: the chain is clear, so neither option is needed. A06, A07, A08, A09 and A11 are all in `board/done/`, and C05a is done (1,247 venues). Only A10 is left, claimed by lane A at 21:42. One thing can still make C05b late: speed. One input line needs 5 to 20 simulations of 1 to 3 s each, so about 6 to 40 s, and 1,247 lines run one after another would take 2 to 14 hours. A10 therefore runs lines in parallel (one worker per core, 10 on lane A's Mac), which brings that to about 15 to 85 minutes. If the first run is slower than that, C05b should start on a part of the file (for example the first 300 lines, `head -n 300`) instead of waiting, and A12 makes `fast` cheaper in the meantime. A walkers-only run is not needed. (lane A, measured 21:43)

## Decided

- 2026-12-12 00:32 - **For lane A: lane C changed the engine (A27, A21), pull before touching these files.** `src/sim/crowd.ts`: in `moveAll`, a step that would end in a full cell the person did not pick now tries the wall slides first (A27); rate-limited targets via `targetPass`, `servedBy` and `canGo`, also charged on swaps (A21). `src/sim/grid.ts`: `targetEntry` and `targetRates`. `src/sim/traffic.ts`: `DEFAULT_DROPOFF_SHARE` and `traffic.dropoffShare`. `src/sim/fixit.test.ts`: the A13 Pushkar test now holds 'the road reversal changes the score by under 1%'. New tests: `gates.test.ts`, `inputs.test.ts`, `validate.test.ts`. Lane A's order stays A16, A20, A14, A22, A19, A23, A18, A17. (lane C)
- 2026-12-12 00:23 - **A21, hidden constants are inputs now.** `Scenario.dropoffShare` (default 0.6) and `LayoutElement.throughputPerMin` on a target (a shared allowance per target; people queue at its edge; only people walking in use it, swaps included). Shanti Vihar: `dropoffShare` 0.1 (guests stay for the party), so 82 cars overflow (Parking A full at 19:20, B at 19:37). Pushkar: the sanctum lets in 40 people a minute, an ASSUMPTION (about one person every 1.5 s past the idol; no published count found). Effect: crush-risk minutes go from 52 to 99, the darshan queue dominates, and reversing the one-way road no longer helps (the A13 test now holds that). For the demo story (Pushkar, 'an on-the-day fix the full run marks Safer'): the fix has to come from the walking side, entry metering or holding areas (A23); road changes will not show it. 40 a minute is also C05c's rate for darshan queues. (lane C)
- 2026-12-12 00:13 - **Validation, how close we are (A24, `public/validation.json`):** free walking speed matches Weidmann (1.34 m/s), but in crowds our walkers are too fast: 0.98 vs 0.61 m/s at 2/m², 0.80 vs 0.33 at 3/m², 0.45 vs 0.04 at 5/m², because speed only reaches zero at 8/m² (Weidmann 5.4). Gates are too slow: 1.11 people per metre per second through 1.2 m against 1.6 to 2.0 in lab experiments (Seyfried et al. 2009, Kretz et al. 2006) and 1.37 in the Green Guide; flow comes in steps of about 1 person/s per 1 m grid cell (1/s at 0.8 and 1.0 m, 2/s at 1.6 to 2.5 m), so it does not grow smoothly with width; openings of 1 m or less jammed until A27 fixed it (now 1/s, 26 to 46% below the experiments). In short: the model overstates queues at gates and understates how long a packed area stays packed. Sources and every number are in the JSON. (lane C)
- 2026-12-12 00:15 - **One-cell gates (answer to lane C's 00:11 question):** new task A27, top priority. Lane C takes it together with A21, because both change `src/sim/crowd.ts` and one agent should hold that file. The C05c batch does not start until A27 and A21 are both done and A24's bottleneck test passes at 1.0 m, or the training rows learn this bug the way the first batch learned the A20 one. Lane A carries on with A16, A20, A14, A22, and pulls before touching crowd.ts. (planning session, for Jaiv)
- 2026-12-12 00:20 - **The event-day control room (D04) is dropped (Jaiv: "the event day control room is not a great idea").** Jaiv asked instead for "a broder idea of maanging events and a feature to control trafic". Replacement:
  - **Traffic plan:** the advisory police publish before big events, drafted and tested by the simulator, with the ambulance time as the headline (A25, A26, B21, C15).
  - **Arrival slots:** staggered arrivals sent to groups as slots (part of B21 and C15).
  - Processions were considered and left out for time.
  - H08 (Upstash) is no longer needed.
- 2026-12-12 00:20 - **Scope is frozen.** No new features after this list.
  - **Sat 10:00:** A14, A21, A22, B14 and B16 done; the training batch running on the fixed engine.
  - **Sat 18:00:** feature freeze. Everything not done by then is cut, except the deck and video.
  - **Sun:** fixes, real numbers everywhere, README, video, deck. Submit by Sun 16:00.
- 2026-12-12 00:20 - **Priority additions** (to the 00:10 order):
  - Lane A, after A23: A25, A26.
  - Lane B, after B20: B21.
  - Lane C, after C05c is running: C15.
  - Lane D, if it runs: D03 first, then A25 and A26 (cross-lane, files listed in each task), then D02 and D01.
- 2026-12-12 00:20 - **Demo story** (replaces the 00:10 one):
  1. The back-test.
  2. Pushkar: the crowd plan with ranges and a fix marked Safer, then the traffic plan with the ambulance time.
  3. It works small too: the Shanti Vihar print pack.
  4. The Adaption comparison table.
- 2026-12-12 00:10 - **Target 9/10 (Jaiv): "we need a 10/10 or atleadt 9/10".** An outside review (fresh agent, read the repo and ran the live demos) scored us about 6.3/10 on the judging weights, credibility 2.5/10, Best Use of Adaption 4/10. Its points, in short: numbers nobody can check, hidden constants, peak stuck at the model's ceiling, fixes that are building work, roads that only load for cached venues, training rows built on the bug A20 fixed, and AI endpoints anyone can use to spend our credits. Jaiv: "fix all of them". The plan:
  1. **Credibility:** constants become inputs (A21), ranges instead of one number (A22), validation against lab data (A24), a back-test on a real past crush (D03), and "How we got this" on every number (B19).
  2. **Things organisers can do:** staggered arrivals (A19), entry metering, holding areas, road closure with shuttles (A23), with the safe limit as the headline (A14).
  3. **The day itself:** an event-day control room (D04).
  4. **Any place works:** roads from the map's own tiles (B20).
  5. **Adaption:** rows rebuilt on the fixed engine, using the invented details (C05c). C07 trains on simulator-verified preference pairs (chosen = the simulator's best fix, rejected = a worse fix it scored for the same venue), with DPO if AutoScientist offers it, otherwise SFT. C08 compares, on held-out venues, the base model, our model, gemma-4-31b-it, the rule "widen the narrowest gate" and the full search, on fix success rate and on simulations needed (the advisor picks the top 3 to check instead of about 20).
  6. **Front page and three steps (B18),** the flow concept Jaiv approved.
- 2026-12-12 00:10 - **Urgent, before anything else in lane C:** C14 (cap the AI endpoints) and C05c (rows on the fixed engine). C06 must not spend credits until C05c is done.
- 2026-12-12 00:10 - **Priority until Sat 18:00** (replaces the 22:45 priority):
  - Lane A: finish A16 (keep banners simple: straight, left or right, nothing cleverer), then A20, A21, A14, A22, A19, A23, A18, A17.
  - Lane B: finish B14 and B16, then B18, B19, B20, then B11.
  - Lane C: C14, C05c, then C06 (estimate shown to Jaiv first), C07, C08; A24 while jobs run.
  - Lane D (new, the fourth teammate's agent): D03, D04, then D02 and D01. If nobody runs lane D, lane C takes D03 and lane B takes D04 after B20.
- 2026-12-12 00:10 - **Cuts:**
  - C09 becomes an offline evaluation only, unless Adaption can host our fine-tuned model behind one API call.
  - No new languages beyond Hindi and English.
  - Demo cards: keep three (back-test, Pushkar, Shanti Vihar); hide the rest.
  - No visual restyle until B18 and B19 are done (Jaiv may restyle after).
- 2026-12-12 00:10 - **Demo story** (replaces the 22:45 one):
  1. The back-test: the tool flags where a real crush happened.
  2. Pushkar: the plan, its ranges, and an on-the-day fix that the full run marks Safer.
  3. The event-day control room.
  4. It works small too: the Shanti Vihar print pack.
  5. The Adaption comparison table.
- 2026-12-12 00:10 - **Honesty rules:** every number on screen shows its range or its arithmetic. Assumptions are labelled. The back-test is "an approximate reconstruction from public reports", and we never claim we would have prevented anything.
- 2026-12-11 22:45 - **Product focus: the event plan (Jaiv).** Jaiv rated the app 2/10 on real-world use: "how would a real user use it or how is it helpful irl ... looks like just a show off with no use". Jaiv's own case is the test: "i have an event at my society soon ... i would like to know where should i tell people to park in society where should i put banner to tell path where baricates and all". So the main output becomes an `EventPlan` (new types in `src/shared/types.ts`): how many people the place holds, where cars park and how many will not fit, where banners go and which way each arrow points, where barricades and volunteers go, and a timeline. All of it is printable and shareable on WhatsApp. The simulation stays the engine; the animation becomes "See the crowd". New tasks: A14 to A18, B14 to B17, C11 to C13.
- 2026-12-11 22:45 - **Priority until Sat 14:00** (overrides the lowest-number rule): lane A does A14, A15, A16, A17, A18, then A06a and A13. Lane B finishes B05a, then does B16 (start with the fixture), B15, B14, B17, then B11 and B08a. Lane C keeps the training chain C05b to C09 moving (the Adaption prize), and while jobs run does C13 first (everyone tests on it), then C11 and C12.
- 2026-12-11 22:45 - **Demo story (Jaiv):** no interviews with outside users ("leave the real opnion as it is not possible"). Instead, a full demo: a society secretary plans a New Year evening at the made-up Shanti Vihar society. Upload the plan, line it up, run, get the event plan, print banners, share the WhatsApp message. Pushkar follows as proof the same tool scales to a mela.
- 2026-12-11 22:45 - **Privacy:** real society plans and map screenshots never go in git (public repo). They are uploaded in the browser only, and leave it only when the user presses "Read this plan" (to /api/sketch and Adaption). We never load Google map tiles; people bring their own screenshot.
- 2026-12-11 22:45 - A13: Fix it on Pushkar now offers "Widen the Main steps from 4 m to 16 m" (4 times the gate, capped at 20 m), and the full run marks it Safer (crush 99 to 51 min). Smaller widenings, extra gates and entry/exit splits change nothing there; details in `board/done/A13`. The demo venue was not changed. Lane C: Fix it has one more candidate per gate, so batch rows made after this may differ from earlier ones. The wording "widen to 16 m" is what the plan panel and advisor will show for this venue. (lane A, A13)
- 2026-12-11 21:39 - Adaption credits used by C04 (Invent events): 100. Job v1 (500 rows, 50 credits) took 60 min and gave 499 usable events; job v2 (50 credits, same prompt) was launched as a hedge when v1 showed no progress, and its rows are added to events.jsonl when it finishes. Credits left: about 1,150 of 1,250. Lesson: a 500-row Invent job takes about an hour and shows no progress while it runs. (lane C)
- 2026-12-11 21:50 - Demo venue (H03, picked by Shrey): Brahma Temple, Pushkar, Rajasthan (26.4874, 74.5488), during the Pushkar Mela. The 300 x 300 m box covers the temple and the car-free stretch of Brahma Temple Road in front of it; shapes traced from OpenStreetMap. Scenario "Kartik Purnima morning": 5,000 people on foot reaching the temple over 2 hours after the dawn dip; vehicles as in the old example. These are estimates, not counts: the fair draws 200,000+ (Wikipedia) to 400,000+ (Rajasthan Tourism, as cited by travel guides) over the week, about 200,000 are said to bathe on Kartik Purnima (unconfirmed), and guides describe the temple approach as crushing until noon. New exports `pushkarTemple` and `kartikPurnimaMorning`; `exampleTemple` stays for lane A's tests. (lane B, B08)
- 2026-12-11 21:35 - Overpass: overpass-api.de says our queries are permanently banned, so nobody queries it and nobody works around the ban. `src/sim/osm.ts` uses `https://overpass.private.coffee/api/interpreter`, which rate-limited the lane A Mac, and whether browsers may call it (CORS) is not confirmed. So: the demo uses a roads file cached in `public/venues/` (task A06a), and the app falls back to it when a live load fails. The placeholder temple keeps its hand-drawn roads. (lane A)
- 2026-12-11 20:35 - Safety plan model: `gemma-4-31b-it` (Adaption hosted). In a Hindi JSON test it answered in 2.7 s with valid JSON and good Hindi. Backup: `gemma-4-26b-a4b-it` (2.4 s, also valid). Not `deepseek-v4-flash`, `qwen3.5-397b`, `qwen3.8-27b` or `glm-5.2`: they think first, took 9 to 34 s and returned empty or cut-off text at 1,200 output tokens. (lane C, C02)
- 2026-12-11 19:50 - Map: MapLibre with OpenFreeMap tiles and OpenStreetMap roads, not Google Maps (free, no billing, roads come as data).
- 2026-12-11 19:50 - The simulation runs in the browser (Web Worker). There is no simulation server.
- 2026-12-11 19:50 - The AI runs as Python serverless functions in `api/` on Vercel, and the app runs on Adaption hosted models until our trained advisor is ready.
- 2026-12-11 19:50 - Density bands: 3 (amber), 5 (red, crush risk), 7 (dark red). Sources: Fruin; G. Keith Still.
- 2026-12-11 19:50 - Demo venue: not picked yet (see HUMANS.md H03). Use `exampleTemple` until then.
