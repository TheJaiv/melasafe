"""Invent ~500 realistic Indian mass-gathering events with Adaption Invent (task C04).

Run from the repo root with ai/.venv/bin/python:

    ai/invent_events.py              price it only (estimate=True, costs nothing)
    ai/invent_events.py --launch     start the generation (costs credits); saves the id in ai/data/invent_job.json
    ai/invent_events.py --download   wait for it, download, keep the rows whose JSON is valid

Output: ai/data/events_raw.jsonl (as downloaded) and ai/data/events.jsonl, one event per line:
    {"id": "evt-0001", "description": "<organiser's words>", "event": {...see EVENT_SHAPE...}}
"""

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "ai" / "data"
JOB_FILE = DATA / "invent_job.json"
RAW_FILE = DATA / "events_raw.jsonl"
OUT_FILE = DATA / "events.jsonl"

ROWS = 500
NAME = "melasafe-events-v1"
IDEMPOTENCY_KEY = "melasafe-c04-events-v1"
SUBDOMAINS = [
    "religion.hinduism",
    "culture.traditions_customs",
    "entertainment.events_live",
    "news.public_safety",
    "transportation.urban_mobility",
]

TEMPLATES = ["temple-compound", "mela-ground", "lane-pandal", "ghat"]
ROAD_PATTERNS = ["single-road", "crossroads", "grid"]
MODES = ["normal", "rush", "exit-all"]
CITY_SIZES = ["village", "town", "city", "metro"]
TIMES = ["early-morning", "morning", "afternoon", "evening", "night"]

EVENT_SHAPE = """{
  "festival": "name of the festival or occasion",
  "place": "kind of place and city or district, e.g. 'hilltop Devi temple near Nashik'",
  "citySize": "village" | "town" | "city" | "metro",
  "timeOfDay": "early-morning" | "morning" | "afternoon" | "evening" | "night",
  "venue": {
    "template": "temple-compound" | "mela-ground" | "lane-pandal" | "ghat",
    "gates": integer 1 to 6,
    "gateWidthM": number 2 to 12 (typical gate width in metres),
    "stalls": integer 0 to 40 (prasad counters, shops, shoe stands),
    "roadPattern": "single-road" | "crossroads" | "grid",
    "parkingLots": integer 0 to 4
  },
  "scenario": {
    "mode": "normal" | "rush" | "exit-all",
    "walkers": integer 300 to 15000 (visitors on foot in the busiest 1 to 3 hours),
    "cars": integer 0 to 2000,
    "twoWheelers": integer 0 to 5000,
    "peoplePerCar": number 2 to 6,
    "arrivalEndMin": integer 15 to 180 (minutes over which most people arrive),
    "durationMin": integer 30 to 240 (arrivalEndMin plus time to clear)
  },
  "localHabits": ["2 to 4 short notes such as 'VIP darshan queue', 'shoes left at the gate', 'procession blocks the road at 7 pm'"]
}"""

DATASET_PROMPT = f"""Realistic crowd-planning briefs for mass gatherings in India: temple festivals, melas, Ganesh and Durga pandals, ghat aartis, dargah urs, gurpurab processions, rath yatras, jatras and village fairs.

Prompt: an organiser, temple trustee or police officer describes an upcoming event in 3 to 6 plain sentences, the way they would in a WhatsApp message: the festival, the kind of place and town, how many people usually come and when, how they arrive (walking from the bus stand, cars, two-wheelers, autos, tractors), the gates and lanes, stalls, and local habits such as VIP queues, prasad counters, shoe stands, processions or everyone leaving together after the aarti. Vary the festival, region, venue type (temple compound, mela ground, lane pandal, river ghat), crowd size from a few hundred to fifteen thousand, time of day, city size from village to metro, and the mix of cars and two-wheelers. Some events are calm normal days, some are festival rushes, some end with everyone leaving at once.

Completion: a single JSON object and nothing else, no markdown, that turns the brief into simulator inputs with exactly this shape:
{EVENT_SHAPE}
The numbers must match the brief: a village jatra does not get 2,000 cars, a metro pandal has many two-wheelers, a lane pandal has 1 or 2 narrow gates. Write all text in English."""


def client():
    load_dotenv(ROOT / ".env")
    key = os.environ.get("ADAPTION_API_KEY", "")
    if not key or key.endswith("..."):
        sys.exit("ADAPTION_API_KEY in .env is missing or still the placeholder.")
    from adaption import Adaption

    return Adaption(timeout=120)


def invent(c, estimate: bool):
    return c.datasets.invent(
        name=NAME,
        training_type="instruction_dataset",
        subdomains=SUBDOMAINS,
        rows=ROWS,
        dataset_prompt=DATASET_PROMPT,
        estimate=estimate,
        idempotency_key=None if estimate else IDEMPOTENCY_KEY,
    )


def wait(c, dataset_id, every_s=60, max_hours=4):
    """Poll until the dataset is finished. Survives network blips (the SDK's own poller does not)."""
    from adaption import APIConnectionError, APITimeoutError, InternalServerError

    deadline = time.monotonic() + max_hours * 3600
    while True:
        try:
            status = c.datasets.get_status(dataset_id)
            if status.status in ("succeeded", "failed", "awaiting_input"):
                return status
            print(f"{datetime.now().strftime('%H:%M')} {status.status} {status.progress or ''}", flush=True)
        except (APIConnectionError, APITimeoutError, InternalServerError) as e:
            print(f"{datetime.now().strftime('%H:%M')} {type(e).__name__}, retrying", flush=True)
        if time.monotonic() > deadline:
            sys.exit(f"still not finished after {max_hours} h; run --download again later")
        time.sleep(every_s)


def _int(v, lo, hi):
    return max(lo, min(hi, int(round(float(v)))))


def _float(v, lo, hi):
    return max(lo, min(hi, round(float(v), 1)))


def clean_event(raw):
    """Parse one completion into a checked event, or raise ValueError."""
    text = (raw or "").strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end <= start:
        raise ValueError("no JSON object")
    e = json.loads(text[start : end + 1])
    v, s = e["venue"], e["scenario"]
    if v["template"] not in TEMPLATES or v["roadPattern"] not in ROAD_PATTERNS or s["mode"] not in MODES:
        raise ValueError("unknown enum value")
    arrival_end = _int(s["arrivalEndMin"], 15, 180)
    return {
        "festival": str(e.get("festival", "")).strip(),
        "place": str(e.get("place", "")).strip(),
        "citySize": e.get("citySize") if e.get("citySize") in CITY_SIZES else "town",
        "timeOfDay": e.get("timeOfDay") if e.get("timeOfDay") in TIMES else "evening",
        "venue": {
            "template": v["template"],
            "gates": _int(v["gates"], 1, 6),
            "gateWidthM": _float(v["gateWidthM"], 2, 12),
            "stalls": _int(v["stalls"], 0, 40),
            "roadPattern": v["roadPattern"],
            "parkingLots": _int(v["parkingLots"], 0, 4),
        },
        "scenario": {
            "mode": s["mode"],
            "walkers": _int(s["walkers"], 300, 15000),
            "cars": _int(s["cars"], 0, 2000),
            "twoWheelers": _int(s["twoWheelers"], 0, 5000),
            "peoplePerCar": _float(s["peoplePerCar"], 2, 6),
            "arrivalStartMin": 0,
            "arrivalEndMin": arrival_end,
            "durationMin": max(arrival_end + 15, _int(s["durationMin"], 30, 240)),
        },
        "localHabits": [str(h).strip() for h in e.get("localHabits", []) if str(h).strip()][:4],
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--launch", action="store_true", help="start the generation (costs credits)")
    ap.add_argument("--download", action="store_true", help="wait for the launched job and download it")
    args = ap.parse_args()
    c = client()

    if args.download:
        job = json.loads(JOB_FILE.read_text())
        status = wait(c, job["dataset_id"])
        print(f"status {status.status}, rows {status.row_count}")
        body = c.datasets.download(job["dataset_id"], file_format="jsonl").read().decode("utf-8")
        RAW_FILE.write_text(body)
        kept, dropped = [], 0
        for line in body.splitlines():
            if not line.strip():
                continue
            row = json.loads(line)
            try:
                event = clean_event(row.get("enhanced_completion"))
                description = (row.get("enhanced_prompt") or "").strip()
                if not description:
                    raise ValueError("empty prompt")
            except (ValueError, KeyError, TypeError):
                dropped += 1
                continue
            kept.append({"id": f"evt-{len(kept) + 1:04d}", "description": description, "event": event})
        OUT_FILE.write_text("".join(json.dumps(k, ensure_ascii=False) + "\n" for k in kept))
        print(f"kept {len(kept)} events, dropped {dropped} -> {OUT_FILE.relative_to(ROOT)}")
        return

    r = invent(c, estimate=not args.launch)
    print(f"estimate: {r.estimate}, rows: {r.rows}, estimated credits: {r.estimated_credits}, available credits: {r.available_credits}")
    print(f"domains: {r.domains}, subdomains: {r.subdomains}")
    if args.launch:
        DATA.mkdir(parents=True, exist_ok=True)
        JOB_FILE.write_text(
            json.dumps(
                {
                    "dataset_id": r.id,
                    "name": r.name,
                    "rows": r.rows,
                    "estimated_credits": r.estimated_credits,
                    "launched_at": datetime.now(timezone.utc).isoformat(),
                    "status": r.status,
                    "constraints_status": r.constraints_status,
                },
                indent=2,
            )
            + "\n"
        )
        print(f"launched dataset {r.id}, status {r.status}, constraints {r.constraints_status} -> {JOB_FILE.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
