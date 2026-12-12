# Back-test: Elphinstone Road foot-overbridge, Mumbai, 29 September 2017

**Approximate reconstruction from public reports.** This page rebuilds one real crowd crush as well as public reports allow, runs it in MelaSafe, and compares where and when the model reaches crush density with what was reported. It does not claim that MelaSafe would have prevented anything.

On the morning of 29 September 2017, a crowd crush on the foot-overbridge between Elphinstone Road (now Prabhadevi) and Parel stations killed 22 or 23 people (reports differ) and injured several dozen more.

Run it: /demos, first card ("Back-test: Elphinstone Road footbridge"). Code: `src/shared/backtest.ts`; test: `src/shared/backtest.test.ts`.

## Why this incident

The task allowed either Elphinstone Road (2017) or New Delhi railway station (15 February 2025). We picked Elphinstone Road because public reports give the size of the bridge and of its exits. For New Delhi, we found no published size for the footbridge or its stairs. The official account (the Railway Minister's written reply to the Rajya Sabha, August 2025) and an RPF report also differ on the time (8:48 pm against 9:15 pm) and on the cause.

## Inputs

| Input | Value | Source |
| --- | --- | --- |
| Bridge deck | 5 m wide, 32 m long, with two exits (north and south) at the place of the incident | Western Railway statement, as reported by [Oneindia](https://www.oneindia.com/india/elphinstone-stampede-no-structural-damage-foot-overbridge-rains-caused-accident-says-western-railway-2553598.html) |
| Width of each of the two exits | 2.1 m | [The Week, "Bridge of death"](https://www.theweek.in/theweek/statescan/bridge-of-death.html) |
| What built the crowd | four trains arrived at about the same time, in heavy rain, in the morning rush | [Wikipedia](https://en.wikipedia.org/wiki/2017_Mumbai_stampede), citing NDTV and Reuters |
| Reported place | the bridge's staircase; people rushed onto it to shelter from heavy rain | Western Railway inquiry, as reported by [Gulf News](https://gulfnews.com/news/asia/india/indian-railway-probe-blames-rain-for-deadly-stampede-1.2104515) and [The Asian Age](https://www.asianage.com/india/all-india/111017/western-railway-probe-blames-heavy-rain-for-elphinstone-stampede-gives-clean-chit-to-officials.html) |
| Reported time | around 10:30 am | [Wikipedia](https://en.wikipedia.org/wiki/2017_Mumbai_stampede), citing NYT and CNN |
| **ASSUMPTION:** crowd | 3,000 people (about 750 from each train) leave by this bridge | No published count. The same run with 400 to 3,000 people is shown below. |
| **ASSUMPTION:** platforms | three platforms, each 4 m by 180 m of walking space, with 3 m stairs up to the deck | Not from a map. Platforms are drawn beside the bridge, since the simulator is flat. |
| **ASSUMPTION:** exits | both exits near the east end of the deck; each flight of stairs is 10 m long on plan | Not from a map |
| **ASSUMPTION:** timing | the trains unload together at 10:15; everyone starts on the platforms at once | Chosen; so only the **place** is a test, not the clock time |
| Not modelled | rain, people standing still on the stairs to shelter, the rumour, people walking the other way | These would all make the crowding worse, not better |

On the simulator's 1 m grid, each 2.1 m exit is two cells (2 m) wide.

## Result

The model's worst crowding is on the exit stairs, which is where the reports place the crush.

| People leaving | Worst place in the model | Crush density (5/m² or more) on the exit stairs, first | Minutes at crush risk | Everyone out after |
| --- | --- | --- | --- | --- |
| 3,000 (assumed) | exit stairs | 0.8 min | 12.6 | 13.1 min |
| 2,250 | exit stairs | 0.8 min | 9.5 | 10.0 min |
| 1,500 | exit stairs | 1.0 min | 5.7 | 6.9 min |
| 750 | top of the exit stairs, on the deck | 1.7 min | 2.8 | 4.7 min |
| 400 | exit stairs | 2.4 min | 1.2 | 3.8 min |

- **Place: matches.** In every crowd size we tried, the worst point is on or at the top of the 2.1 m exit stairs. With 3,000 people, the deck and the platform stairs also pass 5/m² within the first minute and a half.
- **Time: not tested.** We set when the trains unload. The model says how fast the crowding builds: crush density on the exit stairs within a minute of four trains unloading.
- **Range (A22):** 8 runs over different random seeds and a crowd 20% smaller or larger. All 8 reach crush risk, for 10.1 to 15.1 minutes, and the peak hits the model's cap of 8 people/m².
- **Honest limit:** the model also flags 400 people (about half a train) for about a minute. So this back-test shows where the bridge breaks; it does not draw a line between an ordinary morning and the disaster. One reason is known: our gates let through 26 to 46% fewer people per metre than lab experiments ([validation](/validation)), so the model overstates queues at narrow openings. Another: Mumbai footbridges at rush hour were often very crowded without anyone being hurt, and the model does not know about the rain or the rumour.

## What the model would change

Fix it (`findBestFixes`) on the reconstruction:

1. **Widen the south exit stairs** from 2.1 m to 8.4 m. Time at crush risk goes from 12.6 to 8.4 minutes; it does not go away. The Western Railway inquiry also recommended widening the staircase (and moving the booking office). The railway later opened new footbridges built by the Army ([Oneindia](https://www.oneindia.com/india/mumbai-built-by-indian-army-new-elphinstone-road-foot-over-bridge-is-now-open-for-public-2649686.html)).
2. Add an exit from platform 1 (8.8 minutes).

On-the-day measures (holding people on the platforms, letting them up in batches) are task A23, which lane A is working on. Its result for this layout will be added here.

## Tone

This page uses only what public reports say. It holds nobody to blame and gives no personal details of the people who died or were hurt.
