# ai/: Adaption data and training (lane C)

Setup, once per laptop:

```bash
python3 -m venv ai/.venv && source ai/.venv/bin/activate
pip install -r ai/requirements.txt
cp .env.example .env   # then put your own ADAPTION_API_KEY in it
```

Every Adaption job that costs credits is run with `estimate=True` first. Write the estimate in the task's Handoff before you launch it.

Check your key works (lists the hosted models and asks one for "OK"):

```bash
ai/.venv/bin/python ai/smoke.py
```

The safety plan uses `gemma-4-31b-it` (see board/DECISIONS.md).

## From invented events to simulator inputs (C05c)

`ai/make_batch_in.ts` turns each invented event (`ai/data/events.jsonl`, from Adaption Invent) into 2 or 3 generated venues with a scenario. It looks for words in the organiser's brief and the local habits, and maps them like this:

| Invented detail | Words looked for | Simulator input |
| --- | --- | --- |
| Stated crowd | (the number in the event) | `walkers`, capped per venue type: lane pandal 2,500, temple compound 5,000, ghat 6,000, mela ground 8,000 |
| Sharp arrival peak | aarti, procession, visarjan, immersion, at once, together, same time, midnight, fireworks, rush when | arrival window halved, at least 15 min (the same people arrive in half the time) |
| Spread-out arrivals | all day, throughout the day, steady, spread out, trickle | arrival window as stated (up to 90 min); this wins over a sharp-peak word |
| Cars, autos and taxis | auto, rickshaw, taxi, cab | `dropoffShare` 0.8 (most drop people off and leave) |
| Tractors and own vehicles that stay | tractor | `dropoffShare` 0.3 (most park) |
| Both or neither | | `dropoffShare` 0.6 (the engine's default) |
| Darshan or VIP queue | vip, queue, darshan line | target `throughputPerMin` 40 |
| Security or ticket check | security, frisk, metal detector, ticket, check | target `throughputPerMin` 25 (the lower one wins when both appear) |
| Cars, two-wheelers, people per car | (numbers in the event) | as stated, capped at 800 cars and 2,000 two-wheelers |
| Festival and place | | scenario name |

In the 999 events: arrival sharp 627, spread 103, as stated 269; drop-off share 0.8 for 238, 0.6 for 606, 0.3 for 155; target throughput 40 for 399, 25 for 49, none for 551. The rates (40 and 25 people a minute) are assumptions for one line, not measured values. Each line of `batch_in.jsonl` keeps the `details` it was built from. `throughputPerMin` and `dropoffShare` take effect once the engine reads them (A21).
