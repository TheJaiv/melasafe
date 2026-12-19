# MelaSafe

**Check the crowd before you sign the permission.** MelaSafe lets the organiser of a mela, temple event or pandal (and the officer who approves it) test the event on a map before it happens. It simulates people walking and cars driving on the real roads around the venue, says how many people the place can safely take, shows where a crush or a traffic jam would start, tries fixes, and writes the plan in Hindi or English: where cars park, where banners, barricades and volunteers go, and when. Plans print and share on WhatsApp.

Built at Rack It Up 2026 (11 to 13 Dec, with the semi-final changes of 16 and 17 Dec).
**Live site: https://melasafe-woad.vercel.app** (no login). Demo video: [2 min 44 s on YouTube](https://youtu.be/kX4sFcTfvbU). How close the model is to lab data: [/validation](https://melasafe-woad.vercel.app/validation).

![The same temple ground filling from 05:00 to 07:30: with 6,700 people a dark red crush forms at the sanctum, with 1,600 it does not](docs/pushkar-crowds.gif)

*Pushkar's Brahma Temple in the simulator: 6,700 people (an estimate) on the left, 1,600 (within the safe limit) on the right, same layout and same morning. Green is under 3 people per m², amber 3 to 5, red 5 to 7, dark red 7 or more.*

![The plan for the Pushkar Mela demo: 6,700 people claimed, the layout holds about 1,700, crush risk near the sanctum](public/home/result-dark.jpg)

## Who it is for, and why

Crushes in India repeat one pattern: the crowd in the permission is not the crowd that came. At Hathras in 2024 permission was sought for about 80,000, 2.5 to 3 lakh came, and 121 died. At Varanasi in 2016 it was 3,000 asked, about 50,000 came, 24 died. The officers who approve events of 5,000 to 50,000 people (SDMs, police) have no budget for consultants and no way to test a claimed crowd against a venue. Pandal committees, temple trusts and housing societies have to hand them a site plan. MelaSafe computes what the NDMA crowd guide asks for (capacity from flow and holding area, parking, entries and exits). Sources for every fact: [docs/need-research.md](docs/need-research.md).

## Try it (2 minutes, no setup)

Open [/demos](https://melasafe-woad.vercel.app/demos): each card shows where its crowd packs, from a saved run. Press "Open and run" and the plan runs by itself.

| Demo | What the model says (with its stated inputs) |
| --- | --- |
| Pushkar Mela, Kartik Purnima morning | 6,700 claimed, the layout holds about 1,700. Make it safer: letting people in over 4 hours takes crush risk from 99 minutes to 0; holding them in a pen before the entrance takes it to about 36, not gone |
| Kashi Vishwanath Dham, record day | 8,200 in the busiest 10 minutes against a safe range of 2,600 to 2,900. Darshan rate from the published day count ([docs](docs/kashi-vishwanath.md)) |
| Back-test: Elphinstone Road bridge, Mumbai, 2017 | A real crush rebuilt from public reports ([docs](docs/backtest.md)). The model flags crush risk on the exit stairs where the reports place it. Wider stairs or holding people on the platforms alone do not clear it; both together might have lowered it, in the model |
| Back-test: Chinnaswamy Stadium, Bengaluru, 2025 | A second rebuild, approximate ([docs](docs/backtest-chinnaswamy.md)). With 40,000 people and slow ticket checks the model puts crush density at 13 of its 14 gates: it shows the whole frontage at risk, but cannot say which gate, so we do not count it as a match |
| Shanti Vihar society (made up) | The small case: a New Year evening, print pack and arrival slots |

For your own event, [/check](https://melasafe-woad.vercel.app/check) asks four questions and answers in plain words. If it is not safe, "Make it safer" offers changes (a faster way in, a cap on numbers, and a search for more), checks the one you pick with a full run, and puts it into the printed plan and the WhatsApp message.

You can also search any place (a misspelt name still finds it), start from where you stand with "Use my location" on a phone, draw the venue, or upload a photo of a paper plan (read by an Adaption hosted model; the photo stays in your browser until you press "Read this plan").

## How it works

1. **Your place and your event:** pick or draw the venue (gates, walls, queues, parking) and say how many people, cars and two-wheelers, and over how long.
2. **Simulation:** runs in your browser in a Web Worker. People walk on a 1 m grid with speed falling with density, cars drive the real road network (roads from OpenStreetMap, read from the map's own vector tiles, so any place works). The same layout, event and seed always give the same result. Crush risk means 5 people per m² or more, the Fruin and Still bands.
3. **The plan:** the safe limit as a range with its reason, what happens at 1.5, 2 and 3 times the claimed crowd, parking and cars that will not fit, banners and arrows, barricades, volunteer posts (gate cards say by what time how many may have gone in), a timeline, an annexure laid out under NDMA's plan headings.
4. **Make it safer:** the simulator tries stagger arrivals, holding areas, metered entry, wider or extra gates, one-way roads and moving parking, re-runs each in full, and marks a fix Safer only if the full run says so.
5. **For visitors, and if it gets crowded:** a visitor link, QR poster and WhatsApp text, and ready-made alerts for each packed gate with one instruction each for people who have not left, are on the way, or are there. For crowds up to 20,000, the simulator tries each gate's advice before it can be sent. On the day the organiser taps "Send on WhatsApp" on the On the day page and picks the group. The organiser says there is a crowd; the app does not see one.
6. **Short links, for small QR codes:** a visitor or plan link holds the whole plan, so its QR code was about 100 squares wide. When a link is made, the app also asks `/api/short` to keep a copy and gets an 11-character id, so the link is `/go#s=<id>` and the QR code is about 30 squares wide and scans from further away (a Pushkar plan link goes from 1,379 characters to 51). If the store is off or slow, the long link stays and works as before.

**The simulation finds the risks and the AI only explains them.** No density number ever comes from a language model.

## Tech

Vite, React 19, TypeScript, MapLibre GL with OpenFreeMap tiles, OpenStreetMap data, Vercel hosting. About 780 Vitest tests and 160 Python tests. The simulator is our own (`src/sim/`). Two Python functions on Vercel (`api/`) call Adaption's hosted `gemma-4-31b-it`, one for the written plan and one for reading a photo of a paper plan; if the model is slow, fails or the hourly cap is hit, the plan comes from a template, so the main flow never dead-ends. Only the AI text is optional: every number is simulated.

```mermaid
flowchart TB
  subgraph B["Browser"]
    MAP["Map and editor<br/>MapLibre, roads from OpenStreetMap tiles"] --> SIM["Simulator in Web Workers<br/>crowd, cars, safe limit, Fix it"]
    SIM --> RES["Results, plan, papers, share"]
  end
  subgraph V["Vercel: two Python functions"]
    ADV["api/advise.py<br/>written plan; numbers checked"]
    SKE["api/sketch.py<br/>reads a photo of a paper plan"]
  end
  subgraph A["Adaption"]
    GEM["Hosted gemma-4-31b-it"]
    INV["Invent: 999 events"]
    ADD["Adaptive Data: restyle and translate"]
    AUT["AutoScientist: train Qwen3.5-4B"]
  end
  RES -- "the run's numbers" --> ADV --> GEM
  MAP -- "photo" --> SKE --> GEM
  INV --> GEN["Our generator and simulator<br/>2,497 venues, best fix for each"] --> ADD --> AUT
  AUT -- "adapter, run on a laptop" --> PICK["Picks for the demos<br/>src/demos/trainedPicks.json"] --> RES
```

**Where to look in the code**

| What | Where |
| --- | --- |
| One run: people and cars, step by step, and its numbers | `src/sim/engine.ts`, `src/sim/metrics.ts` |
| Walkers on a 1 m grid, speed by density, gates and queues | `src/sim/crowd.ts` |
| Cars on the OpenStreetMap roads | `src/sim/traffic.ts` |
| The risk score (lower is safer) | `src/sim/score.ts` |
| Safe limit: the largest crowd with no spot at crush risk, on three random crowds | `src/sim/safeLimit.ts` |
| Fix it: the changes it can make, applying one, the search | `src/sim/fixit.ts` |
| Parking, banners, volunteer posts and timeline | `src/sim/eventPlan.ts`, `src/sim/signs.ts`, `src/sim/barricades.ts` |
| Running all of it in Web Workers | `src/sim/*InWorker.ts`, `src/sim/pool.ts` |
| The written plan: prompt, number checks, template | `ai/advisor/plan_prompt.py`, `ai/advisor/plan.py`, `ai/advisor/fallback.py` |
| Messages, banners and cards, and their number checks | `ai/advisor/event_texts.py` |
| The proof number (below) | `ai/eval_fixes.py`, `ai/eval_fixes.ts`, results in `ai/results.md` |
| Training rows from the simulator | `ai/build_rows.py` |
| The trained model's pick for each demo | `scripts/trained-picks/`, `src/demos/trainedPicks.ts` |
| Back-tests | `src/shared/backtest.ts`, `docs/backtest.md`, `docs/backtest-chinnaswamy.md` |

**Measured run times** (16 Dec, a 10-core Apple M5 laptop, Pushkar demo with 6,700 people): the safe limit about 17 s after the click, and Make it safer's search for changes about 47 s. The demos open with saved results, so nobody has to wait to see them. In Node, one fast run of Pushkar takes about 19 s and of the example temple about 2 s. The trained model answers one demo in about 35 s on the same laptop.

## How we used Adaption

- **Invent** (datasets `11cd0dd3` and `96b6ee8f`, 500 rows each): 999 invented events from short briefs (arrival habits, cars versus autos, queues and checks), turned into 2,497 simulator venues. We ran the simulator on them to find the best fix for each (1,417 usable: 1,291 to train on, 126 held out for testing).
- **Adaptive Data** (dataset `eb1349e9`): restyled and translated the rows (2,582, English and Hindi), quality score 7.0 to 8.5. The restyle also changed the fix in 1,989 of 2,582 rows, so we check every row against the simulator and keep restyled text only where the fix is intact. A language model cannot be trusted with the numbers or the choice.
- **AutoScientist** (run `588c2dca`, training set `1699e913`): a supervised LoRA training run of Qwen3.5-4B on those checked rows (DPO was refused: it needs 12,000 preference pairs and we have 2,154). AutoScientist's own win rate was 0.497 against the untrained model, under its 0.7 target; our test is stricter and simpler: does the change make the venue safer in the simulator?
- **The result, on 126 venues the model never saw, each run on 5 random crowds** ([method and caveats](ai/results.md)):

  | Advisor | Its fix lowers the risk (95% interval) |
  | --- | --- |
  | Full search: the simulator tries every change (the ceiling) | 95% (93 to 97%) |
  | **Our model, Qwen3.5-4B trained on the checked rows** | **84% (78 to 89%)** |
  | Rule: always widen a gate | 77% (71 to 83%) |
  | Rule: widen the narrowest gate | 58% (51 to 65%) |
  | `gemma-4-31b-it`, a general model | 56% (49 to 63%) |
  | The same Qwen3.5-4B before training | 27% (20 to 33%) |

  Each fix is run on the venue's own random crowd (the one the full search optimised for) and 4 more, so the full search no longer gets 100%. Against "always widen a gate" the difference could still be chance (paired sign test p = 0.08), so we do not say the model beats the rule. Widening a gate wins in 65% of rows because our gates are slower than lab data. **What the trained model is for:** a fast first guess that the simulator then checks with one run, where the full search tries every change (about 47 s on Pushkar). Adaption does not host fine-tuned models and a 4B model does not run in a browser, so its pick for each demo is made ahead of time on a laptop and shipped as data (`src/demos/trainedPicks.json`); it helps most on the example temple (score 93% lower) and does not fit Pushkar.
- **Hosted model:** `gemma-4-31b-it` writes the plan text in Hindi and English; a template takes over if it is down.

## Limits, said plainly

- It flags risky spots. It does not certify an event as safe, and it never replaces the authority's own inspection.
- Compared with lab data ([/validation](https://melasafe-woad.vercel.app/validation)), our walkers move too fast in dense crowds and our gates pass 26 to 46% fewer people than experiments show. So queues at gates are overstated and packed areas clear too soon.
- Some inputs are assumptions and are labelled as such, for example the sanctum letting in 40 people a minute at Pushkar, and the gate widths at Kashi Vishwanath. The Elphinstone back-test is an approximate reconstruction.
- Pushkar is not a crush site; no crush is recorded there. It is a large venue with a known approach, used to show the tool at mela scale.
- Plans stay in the browser until a short link is made; then a copy (the drawn places and the crowd, never a photo or a map picture, plus the helpline number typed for a poster) is kept on our server for 400 days under a random id, and only people with the link can open it. Nothing else about the person is stored.
- Walk area up to 300 x 300 m, roads within about 1.5 km. The simulation is browser-side: Make it safer on Pushkar takes about 47 s on a 10-core laptop, longer on a smaller one.

## Run locally

```bash
npm install
npm run dev     # http://localhost:5173
npm run check   # build + tests
```

Short links and live alerts need an Upstash Redis store (`KV_REST_API_URL` and `KV_REST_API_TOKEN` in Vercel; alerts also need `ALERT_SECRET`). Locally, `python api/short.py` keeps short links in memory and `npm run dev` proxies to it. Without the store the app keeps the long links.

The AI functions need `ADAPTION_API_KEY` (copy `.env.example` to `.env`; never commit it). Without it the app still works and uses template text.

## Future scope

Not built yet. Each would be a new kind of place on the map, with its own effect on the crowd:

- **Resting places and shade:** benches, shaded sheds and water points along long walks, so slow walkers do not stop in the lane.
- **Accessibility:** step-free routes, ramps, wheelchair and elderly lanes, and a check that the main route does not rely on stairs alone.
- **Foot stands (footwear stands):** where people leave shoes before the sanctum. Their queues and the walk back to them change the crowd near the gate.
- **Toilets:** how many, where, and the queues they make.
- **Lockers and cloakrooms:** bags and phones left before darshan, which also cut what people carry into the crush.
- **Prasad distribution:** where prasad is handed out or sold. Its queue and the flow of people carrying it away change the crowd near the sanctum and the exit.
- **Other places:** first-aid posts, drinking water, lost-and-found and shop stalls.
