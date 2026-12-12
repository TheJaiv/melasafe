"""Training rows from the simulator (task C05b).

Run from the repo root, after the batch runner:
    npx tsx scripts/sim-batch.ts ai/data/batch_in.jsonl ai/data/batch_out.jsonl
    npx tsx scripts/sim-batch.ts ai/data/batch_in_v2.jsonl ai/data/batch_out_v2.jsonl   (events from Invent job v2)
    ai/.venv/bin/python ai/build_rows.py      (reads every batch_in*.jsonl and batch_out*.jsonl)

Each venue whose best fix (found and checked by the simulator) cuts the risk score by
MIN_IMPROVEMENT or more becomes one row:
    prompt     = the venue as text: layout summary, scenario and the simulator's numbers,
                 in the same words /api/advise uses, plus the list of allowed changes
    completion = JSON {"fix": Fix, "why": str, "volunteer_spots": [...], "announcements": [...]}
10% of the events (all their venues together) go to heldout.jsonl for the proof test (C08).
"""

import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "ai"))

from advisor.contracts import DENSITY_AMBER, DENSITY_DANGER, centre, num, where  # noqa: E402
from advisor.plan_prompt import band, layout_summary, metrics_summary, scenario_summary  # noqa: E402

DATA = ROOT / "ai" / "data"
ROWS = DATA / "rows.jsonl"
HELDOUT = DATA / "heldout.jsonl"

MIN_IMPROVEMENT = 0.05  # the best fix must cut the score by at least 5%
HELDOUT_SHARE = 10  # percent of events

FIX_KINDS = """Allowed changes (pick exactly one):
- widen-gate: make a gate wider (targetId: a gate id)
- split-entry-exit: make a gate entry only and add an exit gate beside it (targetId: a gate id)
- add-exit: add an exit gate in a wall (targetId: a wall id)
- add-barrier: put a barrier along a road in front of a gate (targetId: a gate id)
- move-dropoff: move a drop-off along its road (targetId: a dropoff id)
- move-parking: move a parking lot closer to or further from the gate (targetId: a parking id)
- one-way-road: make a road one-way (targetId: a road id)
- close-lane: close one lane of a road (targetId: a road id)
- stagger-arrivals: let the same people in over a longer window instead of a rush (targetId: "arrivals"; params: window in minutes)
- meter-entry: volunteers let only so many people a minute through a gate (targetId: a gate id; params: perMin)
- holding-area: people wait in a pen and are let in in batches (targetId: "arrivals"; params: size, everyMin, penM2)
- close-road-shuttle: close a road to cars and set people down at a shuttle stop (targetId: a road id; params: segmentId, stopNodeId, x, y, roadId)"""

INSTRUCTION = (
    "You are a crowd safety advisor for Indian temple festivals and melas. A crowd and traffic simulator "
    "has tested this event. Suggest the one change that makes it safest, and how to staff and announce it.\n"
    'Reply with JSON only: {"fix": {"kind", "targetId", "params", "description"}, "why": str, '
    '"volunteer_spots": [{"p": {"x", "y"}, "note"}], "announcements": [str]}.'
)


def build_prompt(layout, scenario, before) -> str:
    # The generator names venues "<template> <seed>"; show a plain name instead.
    kind = str(layout.get("name", "venue")).split(" ")[0].replace("-", " ")
    return "\n".join(
        [
            INSTRUCTION,
            "",
            "LAYOUT",
            layout_summary({**layout, "name": f"Generated {kind}"}),
            "",
            "SCENARIO",
            scenario_summary(scenario),
            "",
            "SIMULATION RESULTS (current layout)",
            metrics_summary(before),
            "",
            FIX_KINDS,
        ]
    )


def why(before, after, description) -> str:
    """One or two sentences, only from the simulator's numbers."""
    b, a = before, after
    parts = []
    if num(b["peakDensity"]) != num(a["peakDensity"]):
        parts.append(f"peak crowd density goes from {num(b['peakDensity'])} to {num(a['peakDensity'])} people/m² ({band(a['peakDensity']).split(':')[0]})")
    if num(b["minutesAboveDanger"]) != num(a["minutesAboveDanger"]):
        parts.append(f"time at crush risk from {num(b['minutesAboveDanger'])} to {num(a['minutesAboveDanger'])} min")
    if abs(b["maxJamLengthM"] - a["maxJamLengthM"]) >= 20:
        parts.append(f"the longest car queue from {num(b['maxJamLengthM'])} to {num(a['maxJamLengthM'])} m")
    if num(b["timeToClearMin"]) != num(a["timeToClearMin"]):
        parts.append(f"time for everyone to get through from {num(b['timeToClearMin'])} to {num(a['timeToClearMin'])} min")
    if not parts:
        return f"{description}. In the simulator this lowers the overall risk score."
    return f"{description}. In the simulator, " + ", ".join(parts) + "."


def volunteer_spots(layout, before, fix):
    spots = []
    if before["peakDensity"] >= DENSITY_AMBER:
        spots.append({"p": {"x": round(before["peakDensityAt"]["x"], 1), "y": round(before["peakDensityAt"]["y"], 1)}, "note": "Busiest spot: keep people moving and hold new arrivals when it fills up."})
    by_id = {e["id"]: e for e in layout["elements"]}
    target = by_id.get(fix["targetId"])
    if target and target.get("points"):
        c = centre(target["points"])
        spots.append({"p": {"x": round(c["x"], 1), "y": round(c["y"], 1)}, "note": f"At {target.get('label') or target['id']}: guide people through the change ({fix['kind']})."})
    for e in layout["elements"]:
        if e["kind"] == "gate" and e["id"] != fix["targetId"] and e.get("points"):
            c = centre(e["points"])
            spots.append({"p": {"x": round(c["x"], 1), "y": round(c["y"], 1)}, "note": f"At {e.get('label') or e['id']}: keep people moving in one direction."})
    return spots[:5]


def announcements(scenario, before):
    out = ["There is time for everyone. Please walk slowly and do not push."]
    if before["peakDensity"] >= DENSITY_DANGER:
        out.append("Please follow the volunteers' signs: enter by the entry gate and leave by the exit gate.")
    else:
        out.append("After the gate, please keep moving. Do not stop at the entrance.")
    if scenario.get("cars", 0) + scenario.get("twoWheelers", 0) > 0:
        out.append("Drivers, please do not stop at the gate; use the drop-off point and the parking.")
    out.append("Please hold children by the hand and keep elderly people with you.")
    return out


def held_out(event_id: str) -> bool:
    return int(hashlib.sha1(event_id.encode()).hexdigest(), 16) % 100 < HELDOUT_SHARE


def main():
    import argparse

    ap = argparse.ArgumentParser(description="Training rows from the batch runner's output.")
    ap.add_argument("--batch-in", type=Path, nargs="+", default=sorted(DATA.glob("batch_in*.jsonl")))
    ap.add_argument("--batch-out", type=Path, nargs="+", default=sorted(DATA.glob("batch_out*.jsonl")))
    ap.add_argument("--rows", type=Path, default=ROWS)
    ap.add_argument("--heldout", type=Path, default=HELDOUT)
    args = ap.parse_args()

    inputs = {}
    for path in args.batch_in:
        for line in path.read_text().splitlines():
            if line.strip():
                r = json.loads(line)
                inputs[r["id"]] = r

    rows, heldout = [], []
    stats = {"venues": 0, "errors": 0, "no_fix": 0, "small_fix": 0, "kept": 0}
    kinds = {}
    for line in (l for path in args.batch_out for l in path.read_text().splitlines()):
        if not line.strip():
            continue
        out = json.loads(line)
        stats["venues"] += 1
        if "error" in out or out.get("id") not in inputs:
            stats["errors"] += 1
            continue
        if not out["fixes"]:
            stats["no_fix"] += 1
            continue
        best = out["fixes"][0]
        improvement = 1 - best["score"] / out["beforeScore"] if out["beforeScore"] > 0 else 0
        if improvement < MIN_IMPROVEMENT:
            stats["small_fix"] += 1
            continue
        src = inputs[out["id"]]
        layout, scenario, before, fix = src["layout"], src["scenario"], out["before"], best["fix"]
        completion = {
            "fix": fix,
            "why": why(before, best["metrics"], fix["description"]),
            "volunteer_spots": volunteer_spots(layout, before, fix),
            "announcements": announcements(scenario, before),
        }
        row = {
            "id": out["id"],
            "eventId": src["eventId"],
            "prompt": build_prompt(layout, scenario, before),
            "completion": json.dumps(completion, ensure_ascii=False),
            "beforeScore": round(out["beforeScore"], 2),
            "fixScore": round(best["score"], 2),
            "improvement": round(improvement, 4),
        }
        (heldout if held_out(src["eventId"]) else rows).append(row)
        stats["kept"] += 1
        kinds[fix["kind"]] = kinds.get(fix["kind"], 0) + 1

    args.rows.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
    args.heldout.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in heldout))
    print(f"build_rows: {stats}")
    print(f"fix kinds: {dict(sorted(kinds.items(), key=lambda kv: -kv[1]))}")
    print(f"-> {len(rows)} rows in {args.rows}, {len(heldout)} in {args.heldout}")


if __name__ == "__main__":
    main()
