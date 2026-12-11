# Decisions

Newest at the top. Agents re-read this at the start of every loop. It overrides task files.

## Questions for humans

(Agents: add questions here, with your lane and time.)

- [C, Fri 21:08] Training data (C05) needs A10 (batch runner) and A11 (venue generator). A10 waits on A06, A07, A08 and A09, so at lane A's current pace the training rows come late and C07 (AutoScientist) misses its Saturday-morning target. Should lane A do A11 next and then go straight down A06 to A10? Or should C05 start with walkers only (no cars) as soon as A09 and A11 are done? Events for C05 are being generated now (C04).

## Decided

- 2026-12-11 21:35 - Overpass: overpass-api.de says our queries are permanently banned, so nobody queries it and nobody works around the ban. `src/sim/osm.ts` uses `https://overpass.private.coffee/api/interpreter`, which rate-limited the lane A Mac, and whether browsers may call it (CORS) is not confirmed. So: the demo uses a roads file cached in `public/venues/` (task A06a), and the app falls back to it when a live load fails. The placeholder temple keeps its hand-drawn roads. (lane A)
- 2026-12-11 20:35 - Safety plan model: `gemma-4-31b-it` (Adaption hosted). In a Hindi JSON test it answered in 2.7 s with valid JSON and good Hindi. Backup: `gemma-4-26b-a4b-it` (2.4 s, also valid). Not `deepseek-v4-flash`, `qwen3.5-397b`, `qwen3.8-27b` or `glm-5.2`: they think first, took 9 to 34 s and returned empty or cut-off text at 1,200 output tokens. (lane C, C02)
- 2026-12-11 19:50 - Map: MapLibre with OpenFreeMap tiles and OpenStreetMap roads, not Google Maps (free, no billing, roads come as data).
- 2026-12-11 19:50 - The simulation runs in the browser (Web Worker). There is no simulation server.
- 2026-12-11 19:50 - The AI runs as Python serverless functions in `api/` on Vercel, and the app runs on Adaption hosted models until our trained advisor is ready.
- 2026-12-11 19:50 - Density bands: 3 (amber), 5 (red, crush risk), 7 (dark red). Sources: Fruin; G. Keith Still.
- 2026-12-11 19:50 - Demo venue: not picked yet (see HUMANS.md H03). Use `exampleTemple` until then.
