# Back-test: Elphinstone Road foot-overbridge, Mumbai, 29 September 2017

**Approximate reconstruction from public reports.** This page rebuilds one real crowd crush as well as public reports allow, runs it in MelaSafe, and compares where and when the model reaches crush density with what was reported. It does not claim that MelaSafe would have prevented anything.

On the morning of 29 September 2017, a crowd crush on the foot-overbridge between Elphinstone Road (now Prabhadevi) and Parel stations killed 22 or 23 people (reports differ) and injured several dozen more.

Run it: /demos, first three cards (as it happened, with wider exit stairs, and with both precautions), or the back-test section on /validation. Code: `src/shared/backtest.ts`; test: `src/shared/backtest.test.ts`.

## Why this incident

The task lists four candidates in order and asks for the first whose public reports give usable widths, crowd numbers and timing:

1. **Shirgao, Goa, Lairai Devi jatra (3 May 2025).** No width, length or slope of the path from the pond to the fire pit in any report we found. The fact-finding committee's own words are reported only in part ([Scroll](https://scroll.in/latest/1082359/goa-temple-stampede-that-killed-6-was-entirely-preventable-says-probe-report)), and crowd estimates range from 30,000 to over 1.5 lakh.
2. **Tirupati token counters (8 January 2025).** No size for the enclosure or the gate; the judicial commission's findings were not public when we looked.
3. **New Delhi railway station (15 February 2025).** No published size for the footbridge or its stairs. The official account (the Railway Minister's written reply to the Rajya Sabha, August 2025) and an RPF report also differ on the time (8:48 pm against 9:15 pm).
4. **Elphinstone Road (29 September 2017).** Reports give the bridge deck (5 m by 32 m) and both exit widths (2.1 m). This is the one we use.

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

## The runs

Each run is a range: 8 runs over different random seeds and a crowd 20% smaller or larger (`simulateRange`, task A22). "Crush runs" counts runs with a minute or more at 5 people/m² or more. The numbers are also checked by `src/shared/backtest.test.ts`, so they fail the build if the engine changes them.

| Run | Minutes at crush risk | Crush runs | Worst place | Notes |
| --- | --- | --- | --- | --- |
| As it happened (2.1 m exit stairs) | 10.1 to 15.1 | 8 of 8 | the exit stairs | the bridge holds about 160 people leaving at once |
| Wider exit stairs (both doubled to 4.2 m) | 5.1 to 8.0 | 8 of 8 | the platform stairs | holds about 720 |
| People held on the platforms, stairs as built | 1.6 to 3.9 | 8 of 8 | the exit stairs | everyone off in 73 to 112 min |
| Both: wider stairs and people held on the platforms | 0.1 to 0.6 | 0 of 8 | the exit stairs (peak 6/m², below the cap) | everyone off in 18 to 23 min |

- **The permission check:** the model says this bridge holds about 160 people leaving at once without crush risk (`safeLimit`, task A14), against about 3,000 (assumed) from four trains.
- **Wider stairs:** the Western Railway inquiry recommended widening the staircase and moving the booking office ([Gulf News](https://gulfnews.com/news/asia/india/indian-railway-probe-blames-rain-for-deadly-stampede-1.2104515)); we doubled both exit stairs to 4.2 m (ASSUMPTION: the inquiry gave no figure). Make it safer (`findBestFixes`) on the original layout also picks widening the south exit stairs first. Crush-risk time roughly halves; it does not go away, and the worst spot moves to the platform stairs.
- **Held on the platforms:** railway staff stop passengers at the foot of the platform stairs and let them up in batches. The batch comes from A23's holding-area rule, unchanged: let up (safe limit / 5 minutes) a minute, in batches every 5 minutes, which is a batch of about the safe limit (160 as built, 725 with wider stairs). The people waiting stand on the platforms, which hold them at about 1.4/m². Holding alone still gives a few minutes of crush risk as each batch reaches the 2.1 m stairs, and it takes 73 to 112 minutes to clear 3,000 people, which a station could not do. With wider stairs as well, no run spends a minute at crush density (brief moments only, 8 to 36 seconds in all) and everyone is off in 18 to 23 minutes.
- **What this says:** the model suggests the risk might have been lower with both precautions together, and that neither alone was enough. It does not say lives would have been saved.
- **Timing:** the reports give no train-by-train times and no figures for how long the rain kept people on the bridge, only that four trains arrived at about the same time. So every run starts with all the passengers on the platforms at once; we did not invent a timetable. The rain and people stopping on the stairs are not modelled, and would make each run worse.
- A wider bridge had been approved here in 2015; reports say the tender went out only after the crush ([Scroll](https://scroll.in/latest/852521/mumbai-tender-for-new-foot-overbridge-at-elphinstone-was-put-out-hours-after-stampede-says-report)). The railway later opened new footbridges built by the Army ([Oneindia](https://www.oneindia.com/india/mumbai-built-by-indian-army-new-elphinstone-road-foot-over-bridge-is-now-open-for-public-2649686.html)).

## Tone

This page uses only what public reports say. It holds nobody to blame and gives no personal details of the people who died or were hurt.
