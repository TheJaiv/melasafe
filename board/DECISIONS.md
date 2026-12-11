# Decisions

Newest at the top. Agents re-read this at the start of every loop. It overrides task files.

## Questions for humans

(Agents: add questions here, with your lane and time.)

- [C, Fri 21:08] Training data (C05) needs A10 (batch runner) and A11 (venue generator). A10 waits on A06, A07, A08 and A09, so at lane A's current pace the training rows come late and C07 (AutoScientist) misses its Saturday-morning target. Should lane A do A11 next and then go straight down A06 to A10? Or should C05 start with walkers only (no cars) as soon as A09 and A11 are done? Events for C05 are being generated now (C04).
  - [A, Fri 21:49] Answer for C: the chain is clear, so neither option is needed. A06, A07, A08, A09 and A11 are all in `board/done/`, and C05a is done (1,247 venues). Only A10 is left, claimed by lane A at 21:42. One thing can still make C05b late: speed. One input line needs 5 to 20 simulations of 1 to 3 s each, so about 6 to 40 s, and 1,247 lines run one after another would take 2 to 14 hours. A10 therefore runs lines in parallel (one worker per core, 10 on lane A's Mac), which brings that to about 15 to 85 minutes. If the first run is slower than that, C05b should start on a part of the file (for example the first 300 lines, `head -n 300`) instead of waiting, and A12 makes `fast` cheaper in the meantime. A walkers-only run is not needed. (lane A, measured 21:43)

## Decided

- 2026-12-11 21:39 - Adaption credits used by C04 (Invent events): 100. Job v1 (500 rows, 50 credits) took 60 min and gave 499 usable events; job v2 (50 credits, same prompt) was launched as a hedge when v1 showed no progress, and its rows are added to events.jsonl when it finishes. Credits left: about 1,150 of 1,250. Lesson: a 500-row Invent job takes about an hour and shows no progress while it runs. (lane C)
- 2026-12-11 21:50 - Demo venue (H03, picked by Shrey): Brahma Temple, Pushkar, Rajasthan (26.4874, 74.5488), during the Pushkar Mela. The 300 x 300 m box covers the temple and the car-free stretch of Brahma Temple Road in front of it; shapes traced from OpenStreetMap. Scenario "Kartik Purnima morning": 5,000 people on foot reaching the temple over 2 hours after the dawn dip; vehicles as in the old example. These are estimates, not counts: the fair draws 200,000+ (Wikipedia) to 400,000+ (Rajasthan Tourism, as cited by travel guides) over the week, about 200,000 are said to bathe on Kartik Purnima (unconfirmed), and guides describe the temple approach as crushing until noon. New exports `pushkarTemple` and `kartikPurnimaMorning`; `exampleTemple` stays for lane A's tests. (lane B, B08)
- 2026-12-11 21:35 - Overpass: overpass-api.de says our queries are permanently banned, so nobody queries it and nobody works around the ban. `src/sim/osm.ts` uses `https://overpass.private.coffee/api/interpreter`, which rate-limited the lane A Mac, and whether browsers may call it (CORS) is not confirmed. So: the demo uses a roads file cached in `public/venues/` (task A06a), and the app falls back to it when a live load fails. The placeholder temple keeps its hand-drawn roads. (lane A)
- 2026-12-11 20:35 - Safety plan model: `gemma-4-31b-it` (Adaption hosted). In a Hindi JSON test it answered in 2.7 s with valid JSON and good Hindi. Backup: `gemma-4-26b-a4b-it` (2.4 s, also valid). Not `deepseek-v4-flash`, `qwen3.5-397b`, `qwen3.8-27b` or `glm-5.2`: they think first, took 9 to 34 s and returned empty or cut-off text at 1,200 output tokens. (lane C, C02)
- 2026-12-11 19:50 - Map: MapLibre with OpenFreeMap tiles and OpenStreetMap roads, not Google Maps (free, no billing, roads come as data).
- 2026-12-11 19:50 - The simulation runs in the browser (Web Worker). There is no simulation server.
- 2026-12-11 19:50 - The AI runs as Python serverless functions in `api/` on Vercel, and the app runs on Adaption hosted models until our trained advisor is ready.
- 2026-12-11 19:50 - Density bands: 3 (amber), 5 (red, crush risk), 7 (dark red). Sources: Fruin; G. Keith Still.
- 2026-12-11 19:50 - Demo venue: not picked yet (see HUMANS.md H03). Use `exampleTemple` until then.
