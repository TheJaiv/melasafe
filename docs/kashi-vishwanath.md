# Kashi Vishwanath Dham demo: where every input comes from

Task D05. Code: `src/demos/kashiVishwanath.ts`. Card on `/demos`: "Kashi Vishwanath Dham, Varanasi: busiest 10 minutes of the record day". Written Sat 12 Dec 2026.

**What this demo is.** The tool run on a real, bounded temple with a published daily visitor count, so that the darshan rate comes from a source instead of a guess. **What it is not.** It is not a safety finding about the real Dham. The model leaves out the queue barricading and online darshan passes the Dham really uses, and three of its inputs are our assumptions (marked below). Say "the model, with these inputs", never "the Dham is unsafe".

Status in the tables: **sourced** (a document or map says it), **traced** (read off the map by us), **derived** (worked out from a sourced number), **assumption** (nobody publishes it; we picked it).

## The place (OpenStreetMap, ODbL)

Data: (c) OpenStreetMap contributors, ODbL. One request to `api.openstreetmap.org/api/0.6/map` for the box 83.0090,25.3095,83.0125,25.3125 (about 400 x 340 m) on Sat 12 Dec 2026. The venue origin is node 5841246496 "Kashi Vishwanath Temple" (25.3108256, 83.0105711); x and y in the code are metres from it.

| Input | Value | Status | Source |
| --- | --- | --- | --- |
| Outline of the Dham (walls) | 37-point outline, about 410 x 198 m | traced | OSM way 1231838841 "Kashi Vishwanath Dham, varanasi" |
| Darshan area | the temple footprint, 75 x 43 m | traced | OSM way 1231838840 (building=temple) |
| Gates | two foot gates: one at the north-west edge, one on the Ganga side | traced | OSM nodes 11424780225 and 11424780224 (barrier=gate, foot=yes, motor_vehicle=no) |
| Next-door building | kept as a block people cannot walk through | traced | OSM way 295336827, name as mapped; it is not part of the queue |
| Lanes and roads | 40 segments from 39 nodes; kinds from the OSM highway tag | traced | OSM highway ways in the box (tertiary, residential, living_street, service) |
| Arrival points | 12 m outside each gate, on the lane side | assumption | where the lanes meet the gates |
| Length check | the traced outline is 410 m long; the corridor section is about 60 to 70 m wide | check only | government releases describe a corridor of about 400 m by 75 m ([PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=1780650)); not used as an input |

## The widths and rates

| Input | Value | Status | Source |
| --- | --- | --- | --- |
| Width of each gate | 6 m | **assumption** | No width is published for either gate. 6 m is a guess for a foot gate into a courtyard; the result depends on it a lot. |
| Gate roles | both gates let people in and out | **assumption** | OSM does not tag a role. The Dham does use separate entry and exit routes ([Patrika](https://www.patrika.com/en/religion-and-spirituality/kashi-vishwanath-temple-darshan-a-flood-of-devotees-in-january-2025-19357352)), but we could not find which gate is which. |
| Busiest day | 6,55,878 devotees on 27 Jan 2025 | sourced | [Patrika](https://www.patrika.com/en/religion-and-spirituality/kashi-vishwanath-temple-darshan-a-flood-of-devotees-in-january-2025-19357352), updated 30 Jan 2025, table "Devotee Numbers: 11th to 28th January 2025" (it names 27 Jan the highest). The article's 18 daily figures add up to 68,48,217, not the 65,90,707 total it states; we use the single-day figure. |
| Opening hours | about 20 hours (03:00 to 23:00) | **assumption** | Not in the Patrika article. A listing site gives 03:00 to 23:00 ([Shubh Panchang](https://shubhpanchang.com/temples/kashi-vishwanath-jyotirlinga-temple)) and a travel site 02:30 to 23:00 ([Veena World](https://www.veenaworld.com/blog/a-holy-visit-to-kashi-vishwanath-temple-varanasi)); neither is the temple's own notice. |
| Darshan rate | 550 a minute | derived | 6,55,878 / (20 x 60) = 547 a minute on average, rounded. Everyone who came got through, so the rate is at least this on the day. |
| Size of the slice | 8,200 people in 10 minutes (820 a minute) | derived + **assumption** | 547 x 1.5 x 10 = 8,198, rounded to 8,200. The peak factor of 1.5 over the day's average is our guess. |
| Time at the darshan area | 5 minutes | engine setting | `DWELL_SEC` in `src/sim/crowd.ts`, the same for every venue |
| What a gate lets through | 82 people a minute for each metre | engine setting | `GATE_FLOW_PER_M` in `src/sim/grid.ts`. Lane A's check (A24) found this is 26 to 46% below lab figures, so gates are the pinch point more often in the model than in life. |
| Vehicles | none | assumption | the lanes round the Dham are foot traffic in practice; no cars or two-wheelers are sent |

## What the model says with these inputs

From the run of Sat 12 Dec 2026 (full run, seed 42; numbers move a little with the seed):

- The crowd clears in about 29 minutes. The darshan area itself is not the problem, because its footprint is large.
- Peak density is 8 people per m², the top band, at the north-west gate in the first two minutes. The lane-side approach (between the next-door building and the Dham wall) stays at crush-risk density for most of the run.
- The tool's safe range for the same venue and the same people is about **2,600 to 2,900 people in the 10 minutes** (A14 and A22; B36 added the real buildings and spreading over free gates), against the 8,200 claimed for the record day. That range is driven by the assumed 6 m gate and the engine's gate rate.

How to say it: "With a 6 m gate, which we assumed, the model says the north-west gate approach could not take 820 people a minute. The real Dham uses barricaded queues and online passes, which the model does not have. Here is the check an organiser or a police officer would run on their own gates."

## What would change the result

Measure the real gate widths and which gate is the entry. Replace the 1.5 peak factor with the hourly counts from the temple. Add the barricaded queue lanes (the tool's `holding-area` and `meter-entry` fixes exist for this).
