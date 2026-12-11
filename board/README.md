# MelaSafe build plan

**Goal:** a live web app where a mela or temple organiser draws their event on a real map, simulates the crowd and the traffic around it, gets a safer layout from "Fix it", and a safety plan in Hindi or English.

**Architecture:** a React app (lane B) draws the map, editor and playback. It calls the simulation (lane A), which runs in the browser in a Web Worker: people walk on a 1 m grid inside a walk area of up to 300 x 300 m, and cars drive on the real road network within about 1.5 km. Python serverless functions on Vercel (lane C) call Adaption's hosted models for the safety plan. Offline Python scripts use the simulator to build training data and train our own advisor model with Adaption.

**Rule of thumb:** the simulation finds the risks, and the AI reads drawings and explains results. The AI never invents density numbers.

**Tech stack:** Vite, React 19 and TypeScript; MapLibre GL with OpenFreeMap tiles (`https://tiles.openfreemap.org/styles/liberty`); OpenStreetMap roads via the Overpass API (cached as JSON for the demo venue); Nominatim for place search; Vitest; Python 3 with the `adaption` SDK; Vercel for hosting.

**Contracts:** `src/shared/types.ts` (Layout, Scenario, SimResult, Metrics, Fix, SafetyPlan, AdviseRequest), `src/shared/geo.ts` (lat/lng to local metres) and `src/shared/examples.ts` (the demo layout and scenario).

## Global constraints

- Submit by **Sun 13 Dec 2026, 4 PM IST**. The live link must work until 20 Dec.
- Density bands: green below 3 people/m², amber 3 to 5, red 5 or more, dark red 7 or more (`DENSITY_*` in types.ts).
- Same layout, scenario and seed must give the same result: use the seeded random number generator, never `Math.random()` in the sim.
- Walk area at most 300 x 300 m. Roads within about 1.5 km. Fix it tries only the `FixKind` list.
- Everything shown on screen is either a real sim result or labelled "mock".
- Hindi and English at minimum for the safety plan.

## Review focus (things no single task tests but users will hit)

1. A layout where some target cannot be reached from any spawn or gate (walls drawn closed). The sim must say so, not hang (A01, A02).
2. Zero cars, or zero walkers, in a scenario. Every part must still run (A03, A07).
3. Overpass or Nominatim being slow or down during the demo. Use the cached demo venue (A06, B07).
4. The Adaption API failing or timing out. `/api/advise` must fall back to a template plan (C03).
5. Phones and small laptop screens. Judges will open the link on whatever they have (B11).

## How the board works

One file per task. Tasks move from `todo/` to `doing/` to `done/` (see AGENTS.md section 3). The number gives the order inside a lane. `HUMANS.md` lists the jobs only people can do, `DECISIONS.md` records decisions and questions, and `LANES.md` shows who runs which lane.
