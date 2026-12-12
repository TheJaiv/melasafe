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
- **Arrivals (ASSUMED shares):** Cubbon Park metro 45%, MG Road metro 40%, Queen's Circle 5%, the Vidhana Soudha side through Cubbon Park 5%, Cubbon Road east 5%. The split is the team's local knowledge that most people came by the two metro stations. No station counts were found: Hans India (5 June 2025) reports a record day on Namma Metro, and Cubbon Park and Vidhana Soudha stations shut from 4:30 PM; a search summary says BMRCL named Vidhana Soudha among the busiest stations, which would put more on that side than we do.
- **Capacity and gate choice:** the stadium takes 35,000 (reports say 32,000 to 40,000; ASSUMED), and people switch to a less crowded gate when the walk there beats the queue.
- **Crowd (ASSUMED):** 40,000 people reach the gates between 14:00 and 17:00; 60% of them between about 15:12 and 15:48 (the engine's rush mode). Each setup is 3 runs: seeds 2025 to 2027 with 40,000, 48,000 and 32,000 people.
- **Engine:** MelaSafe's own, 1 m grid, 0.5 s steps, density measured every 30 s. Only people outside the grounds are counted. A gate counts as "at crush density" when someone within 25 m of it, nearest to it, is at 5 people/m² or more for at least a minute.

## Results

40,000 people, 3 runs each. "Before" is the first run's ticket-checks result (nearest gate only, 30% from the Vidhana Soudha side, no limit inside, people inside the grounds counted too).

| Gate | Reported | Ticket checks, every gate (30 a minute each) | Every gate at full speed | Only 2, 7, 18 open | Before (ticket checks) |
| --- | --- | --- | --- | --- | --- |
| 1 | 1 died | 3 of 3 runs, 77 to 174 min | 2 of 3, up to 115 min | 3 of 3, 5 to 102 min | 3 of 3, 200 to 202 min |
| 2 | crush named | 3 of 3, 68 to 134 | 2 of 3, up to 102 | 3 of 3, 47 to 133 | 3 of 3, 109 to 123 |
| 3 | | 3 of 3, 65 to 128 | 2 of 3, up to 96 | 3 of 3, 20 to 126 | 2 of 3, up to 95 |
| 4 | | 3 of 3, 66 to 126 | 2 of 3, up to 90 | none | none |
| 5 | | 3 of 3, 63 to 127 | 2 of 3, up to 89 | none | none |
| 6 | 2 died | 3 of 3, 66 to 128 | 2 of 3, up to 86 | none | **none** |
| 7 | 4 died | 3 of 3, 109 to 132 | 2 of 3, up to 99 | 3 of 3, 57 to 134 | 3 of 3, 22 to 112 |
| 8 | | 3 of 3, 111 to 198 | 3 of 3, 4 to 130 | 3 of 3, 48 to 133 | 3 of 3, 122 to 131 |
| 9 | | 3 of 3, 177 to 205 | 3 of 3, 36 to 134 | 2 of 3, up to 18 | 3 of 3, 191 to 204 |
| 17 | crush named (4 died at 17 to 21) | 2 of 3, up to 106 | 2 of 3, up to 91 | 1 of 3, 4 | 2 of 3, up to 44 |
| 18 | crush named | **none** | none | 3 of 3, 10 to 122 | **none** |
| 19 | | 2 of 3, up to 45 | 2 of 3, up to 95 | 2 of 3, up to 35 | none |
| 20 | | 3 of 3, 18 to 77 | 2 of 3, up to 96 | 1 of 3, 12 | none |
| 21 | crush named, forced open | 3 of 3, 180 to 204 | 3 of 3, 37 to 134 | none | 3 of 3, 134 |
| Anywhere | | 189 to 205 min | 40 to 134 min | 57 to 133 min | 200 to 203 min |

**Road by road.** Fixed before the runs: a road is "blocked" while some 10 m stretch has 5 people/m² or more across its whole width.

| Road | Reported deaths | Ticket checks | Every gate at full speed | Only 2, 7, 18 open |
| --- | --- | --- | --- | --- |
| Queen's Road (assumed 18 m wide) | 7 | never | never | 0 to 40 min |
| Link Road (assumed 8 m wide) | 4 | 109 to 183 min | 3 to 111 min | 0 to 103 min |

**For the deck:**

- **The gate-by-gate match tells nothing apart.** With ticket checks the model puts crush density at 13 of the 14 mapped gates. It covers 6 of the 7 named ones (all but 18), and 13 gates picked at random would cover 6 or 7 every time.
- Before the change it flagged 8, hit 5 and missed 6 and 18; 8 picked at random do that well about 30% of the time. That was weak evidence, and it is now none.
- The change that does this is people moving to less crowded gates. With the new shares and capacity but nearest gate only (1 run), it flags Gates 1, 7, 8, 9, 17 and 21.
- Link Road, where 4 died, is blocked across in the model; Queen's Road, where 7 died, is not under ticket checks. Our assumed widths largely explain that.
- With every gate open at full speed there is less crush density (40 to 134 min against 189 to 205). The model suggests opening every gate early would have **lowered the risk, not removed it**.

**2 and 3 lakh people** (the reported crowd, with the stadium taking 35,000). 3 runs each, the crowd not varied; lowest to highest run.

| | Ticket checks, 2 lakh | Ticket checks, 3 lakh | Only 2, 7, 18 open, 2 lakh | Only 2, 7, 18 open, 3 lakh |
| --- | --- | --- | --- | --- |
| Stadium full at | 15:54 to 15:56 | 15:53 | 15:20 | 15:15 |
| Still outside at 17:30 | 1.65 lakh | 2.65 lakh | 1.65 lakh | 2.65 lakh |
| Gates at crush density | all 14 | all 14 | all 14 | all 14 |
| Link Road blocked somewhere | 201 to 205 min | 203 to 205 min | 139 to 144 min | 178 to 181 min |
| Link Road at the worst moment | one 10 m stretch | one 10 m stretch | **all 230 m** | **all 230 m** |
| Queen's Road blocked somewhere | 131 to 132 min | 152 to 156 min | 129 to 132 min | 170 to 173 min |
| Queen's Road at the worst moment | **all 190 m** | **all 190 m** | **all 190 m** | **all 190 m** |

- **With only three gates open, the model fills Link Road from end to end** at the worst moment. It is blocked somewhere along it for over two hours at 2 lakh and about three at 3 lakh. Queen's Road fills from end to end in every one of these runs. How long the whole length stays blocked was not measured.
- **With ticket checks at all 14 gates, Link Road is blocked at one 10 m stretch only.** That block keeps most people out of the rest of the road: about 1,100 to 1,300 people are on it, against about 10,700 with three gates open.
- **This is not a test of the model.** With 1.65 to 2.65 lakh people left on the streets around a full stadium, every gate and both roads jam. It shows what the reported crowd does to streets this size, not that the model picks out where people died. Our map also ends about 300 m from the stadium and nobody gives up and leaves, so it packs people closer than they may have been.
- The demo card and the figures above stay at 40,000: a 2 lakh run takes 4 to 11 minutes on our laptops with nothing drawn, too slow for the browser card.

## Limits (say these out loud)

- **Gate choice is simple.** People walk to the nearest gate and move to a less crowded one when that is quicker. On the day people also broke gates open and were turned away.
- **Gate positions** come from a schematic and may be tens of metres off. Gate 9 is about 30 m from Gate 7.
- **Time is not a test.** The arrival peak was taken from the reported timeline.
- **Crowd size, arrival shares, capacity and road widths are assumptions.** 40,000 at the gates against 2 to 3 lakh reported around the stadium.
- **The engine** caps density at 8 people/m², walks people faster in dense crowds than lab data (see /validation), and has no crush forces. Treat crush density as unsafe, not as a prediction of deaths.
- **A big run:** the demo card (`/plan?demo=backtest-chinnaswamy`) runs the ticket-checks setup, 40,000 people for three and a half hours, in one to three minutes in the browser. Above 20,000 people the plan screen skips the safe limit, "If more come" and the barricade check.

## Re-run

The committed results are in `scripts/backtest-chinnaswamy/results/` (`before.json` is the first run). The same seed gives the same numbers.

```bash
cd scripts/backtest-chinnaswamy
python3 -I build_layout.py                 # needs numpy; writes layout.json (--demo also writes the demo card's layout)
npx tsx run.ts slow-checks 40000 2025      # also all-open, three-open; seeds 2025 to 2027; -nearest turns gate switching off
python3 -I summarize.py                    # per-gate and per-road table
python3 -I draw_heat.py results/heat-slow-checks-40000.json ../../public/backtests/chinnaswamy-slow-checks.svg "title"
```
