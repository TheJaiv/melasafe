# Back-test 2: M. Chinnaswamy Stadium, Bengaluru, 4 June 2025

An **approximate reconstruction**, not a replay of the day. It asks one question: on the streets and gates as they were, where does MelaSafe's engine put crush density (5 people/m² or more), and does that match where the crush was reported? Nothing was tuned to match the deaths.

Shown on /validation. Re-run with `scripts/backtest-chinnaswamy` (see the end).

## What was reported

| What | Value | Source |
| --- | --- | --- |
| Deaths | 11 | state government memo to the Karnataka High Court |
| Deaths by gate | Gate 7: 4, Gate 6: 2, Gate 1: 1, Gates 17 to 21: 4 | same memo (https://www.deccanherald.com/amp/story/india%2Fkarnataka%2Fchinnaswamy-stampede-sit-will-probe-and-fix-accountability-govt-to-hc-3572916) |
| Gates where a crush was named | 2, 2A, 6, 7, 15, 17, 18, 21 | news reports, collected in the team's brief |
| Gates forced open | 1, 2 and 21 | government report (https://www.thenewsminute.com/karnataka/bengaluru-stampede-govt-report-blames-rcb-and-kohli-video-for-massive-crowds) |
| Gates opened | "only three"; which three was not found | reports |
| Time | crush 15:30 to 17:30; gates opened about 15:00 and closed over QR problems (a court petition) | reports |
| Stadium unsafe for mass gatherings; 79 of 515 personnel outside the gates | Justice John Michael Cunha Commission | https://www.espncricinfo.com/ci/content/story/1496712.html |
| Crowd | stadium holds 32,000 to 35,000; about 2 to 3 lakh around it; police: about 50,000 within 1 km | reports |

## Inputs

- **Streets:** OpenStreetMap as it was on 1 June 2025 (`chinnaswamy_sim.geojson`, data © OpenStreetMap contributors, ODbL), 350 m around the stadium.
- **Walkable area:** roads buffered to ASSUMED widths (Queen's Road 18 m, Link Road 8 m, Cubbon Road 20 m, MG Road 22 m; other roads 5 to 14 m by kind; footpaths 3 m), minus buildings. The underground Cubbon Park metro station does not block the street. Medians stay walls.
- **Stadium grounds:** the KSCA grounds polygon plus Mahatma Gandhi Park (where Gates 1 to 3 are), walled, with the inside as the target.
- **Gates:** 14 gates placed from an undated schematic gate map (positions may be tens of metres off): Gates 1 to 9 on Queen's Road and 17 to 21 on Link Road. Gates 2A and 10 to 16 are not on that map, so they are missing. Each is 3 m wide (ASSUMED) and passes up to 82 people a minute per metre (Green Guide), so about 246 a minute.
- **Arrivals (ASSUMED shares):** Cubbon Park metro 35%, the Vidhana Soudha side through Cubbon Park 30%, MG Road metro 20%, Queen's Circle 10%, Cubbon Road east 5%.
- **Crowd (ASSUMED):** 40,000 people reach the gates between 14:00 and 17:00; 60% of them between about 15:12 and 15:48 (the engine's rush mode). Each setup is 3 runs: seeds 2025 to 2027 with 40,000, 48,000 and 32,000 people.
- **Engine:** MelaSafe's own, 1 m grid, 0.5 s steps, density measured every 30 s. A gate counts as "at crush density" when someone within 25 m of it, nearest to it, is at 5 people/m² or more for at least a minute.

## Results

| Gate | Reported | Ticket checks, every gate (30 a minute each) | Every gate at full speed | Only 2, 7, 18 open |
| --- | --- | --- | --- | --- |
| 1 | 1 died | 3 of 3 runs, 200 to 202 min, from 14:09 | 3 of 3, 44 to 74 min, from 15:20 | 3 of 3, 61 to 124 min |
| 2 | crush named | 3 of 3, 109 to 123 min, from 15:28 | none | 3 of 3, 80 to 133 min |
| 3 | | 2 of 3, up to 95 min | none | 3 of 3, 37 to 108 min |
| 4, 5 | | none | none | none |
| 6 | 2 died | **none** | none | none |
| 7 | 4 died | 3 of 3, 22 to 112 min, from 15:33 | none | 3 of 3, 41 to 70 min |
| 8 | | 3 of 3, 122 to 131 min | none | 3 of 3, 30 to 64 min |
| 9 | | 3 of 3, 191 to 204 min, from 14:07 | 3 of 3, 41 to 59 min, from 15:17 | 1 of 3 |
| 17 | crush named (4 died at 17 to 21) | 2 of 3, up to 44 min, from 15:18 | none | none |
| 18 | crush named | **none** | none | none |
| 19, 20 | | none | none | none |
| 21 | crush named, forced open | 3 of 3, 134 min, from 15:17 | none | none |
| Anywhere | | 200 to 203 min in all | 47 to 78 min in all | 81 to 133 min in all |

**For the deck:**

- The model puts the worst crowding on **Queen's Road**, where 7 of the 11 deaths happened, in every setup.
- With ticket checks slowing every gate, it flags **Gates 1, 2, 7, 17 and 21**, all named in reports. It **misses Gates 6 and 18**, and it also flags **Gates 3, 8 and 9**, which reports do not name.
- With every gate open at full speed, crush density drops from about 200 minutes to 47 to 78, still at the two ends of Queen's Road (Gates 1 and 9). The model suggests opening every gate early would have **lowered the risk, not removed it**.

## Limits (say these out loud)

- **Nearest gate only.** In the model everyone walks to the nearest gate and stays in its queue. On the day people moved between gates, broke some open and were turned away. So the model sends nobody to Gates 4 to 6, between the two main streams, and that is why it misses Gate 6.
- **Gate positions** come from a schematic and may be tens of metres off. Gate 9, which the model flags, is about 30 m from Gate 7.
- **Time is not a test.** The arrival peak was taken from the reported timeline.
- **Crowd size and arrival shares are assumptions.** 40,000 at the gates against 2 to 3 lakh reported around the stadium.
- **The engine** caps density at 8 people/m², walks people faster in dense crowds than lab data (see /validation), and has no crush forces. Treat crush density as unsafe, not as a prediction of deaths.
- **A big run:** the demo card (`/plan?demo=backtest-chinnaswamy`) runs the ticket-checks setup, 40,000 people for three and a half hours, in about a minute in the browser. Above 20,000 people the plan screen skips the safe limit, "If more come" and the barricade check.

## Re-run

```bash
cd scripts/backtest-chinnaswamy
python3 -I build_layout.py                 # writes layout.json
npx tsx run.ts slow-checks 40000 3 > out-slow-checks.jsonl   # also all-open, three-open; about a minute a run
python3 -I summarize.py                    # per-gate table, writes summary.json
HEAT=1 npx tsx run.ts slow-checks 40000 1 && python3 -I draw_heat.py heat-slow-checks-2025.json ../../public/backtests/chinnaswamy-slow-checks.svg "title"
```
