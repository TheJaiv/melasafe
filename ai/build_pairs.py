"""Preference pairs from the simulator (task C07a), for DPO training in C07.

Run from the repo root, after the C05c batch (its files are git-ignored, on Jaiv's MacBook):
    ai/.venv/bin/python ai/build_pairs.py              writes ai/data/pairs.jsonl
    ai/.venv/bin/python ai/build_pairs.py --upload     also uploads it as a raw preference dataset (free)

For every venue build_rows.py keeps (best fix cuts the score by 5% or more), each other fix the
simulator scored for that venue gives one pair:
    prompt    the same text as rows.jsonl (so C08's held-out test asks what training saw)
    chosen    the completion for the simulator's best fix
    rejected  the completion for the worse fix, written the same way
A pair is kept only when the rejected fix's score is at least MIN_GAP of the starting score worse,
so the preference is clear. Held-out events (heldout.jsonl) give no pairs.
"""

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "ai"))

import build_rows  # noqa: E402

DATA = ROOT / "ai" / "data"
PAIRS = DATA / "pairs.jsonl"
JOB = DATA / "train_job.json"
NAME = "melasafe-pairs-v1"
MIN_GAP = 0.02

# The C05c rows were built before A19 added stagger-arrivals to the allowed list, and the batch never
# tried it, so the pairs use the same list as rows.jsonl and heldout.jsonl.
FIX_KINDS_C05C = "\n".join(l for l in build_rows.FIX_KINDS.splitlines() if not l.startswith("- stagger-arrivals"))


def completion(layout, scenario, before, scored) -> str:
    fix = scored["fix"]
    return json.dumps(
        {
            "fix": fix,
            "why": build_rows.why(before, scored["metrics"], fix["description"]),
            "volunteer_spots": build_rows.volunteer_spots(layout, before, fix),
            "announcements": build_rows.announcements(scenario, before),
        },
        ensure_ascii=False,
    )


def build(batch_in: Path, batch_out: Path):
    build_rows.FIX_KINDS = FIX_KINDS_C05C
    inputs = {}
    for line in batch_in.read_text().splitlines():
        if line.strip():
            r = json.loads(line)
            inputs[r["id"]] = r
    pairs, stats, kinds = [], {"venues": 0, "kept_venues": 0, "heldout": 0, "close": 0, "pairs": 0}, {}
    for line in batch_out.read_text().splitlines():
        if not line.strip():
            continue
        out = json.loads(line)
        stats["venues"] += 1
        if "error" in out or out.get("id") not in inputs or not out["fixes"] or out["beforeScore"] <= 0:
            continue
        best = out["fixes"][0]
        if 1 - best["score"] / out["beforeScore"] < build_rows.MIN_IMPROVEMENT:
            continue
        src = inputs[out["id"]]
        if build_rows.held_out(src["eventId"]):
            stats["heldout"] += 1
            continue
        stats["kept_venues"] += 1
        layout, scenario, before = src["layout"], src["scenario"], out["before"]
        prompt = build_rows.build_prompt(layout, scenario, before)
        chosen = completion(layout, scenario, before, best)
        for worse in out["fixes"][1:]:
            gap = (worse["score"] - best["score"]) / out["beforeScore"]
            if gap < MIN_GAP:
                stats["close"] += 1
                continue
            pairs.append(
                {
                    "id": f"{out['id']}:{worse['fix']['kind']}",
                    "eventId": src["eventId"],
                    "prompt": prompt,
                    "chosen": chosen,
                    "rejected": completion(layout, scenario, before, worse),
                    "gap": round(gap, 4),
                }
            )
            key = f"{best['fix']['kind']} > {worse['fix']['kind']}"
            kinds[key] = kinds.get(key, 0) + 1
    stats["pairs"] = len(pairs)
    return pairs, stats, kinds


def upload(path: Path):
    from dotenv import load_dotenv

    load_dotenv(ROOT / ".env")
    from adaption import Adaption

    c = Adaption(timeout=180)
    up = c.datasets.upload_file(path, name=NAME, processing_mode="raw", column_mapping={"prompt": "prompt", "chosen": "chosen", "rejected": "rejected"})
    dataset_id = getattr(up, "dataset_id", None) or getattr(up, "id", None)
    status = c.datasets.wait_for_completion(dataset_id, timeout=1800)
    job = json.loads(JOB.read_text()) if JOB.exists() else {}
    job.update(pairs_dataset_id=dataset_id, pairs_name=NAME, pairs_status=status.status, pairs_uploaded_at=datetime.now(timezone.utc).isoformat())
    JOB.write_text(json.dumps(job, indent=2) + "\n")
    print(f"uploaded {path.name} as {dataset_id}, status {status.status}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--batch-in", type=Path, default=DATA / "batch_in.jsonl")
    ap.add_argument("--batch-out", type=Path, default=DATA / "batch_out.jsonl")
    ap.add_argument("--out", type=Path, default=PAIRS)
    ap.add_argument("--upload", action="store_true")
    args = ap.parse_args()

    pairs, stats, kinds = build(args.batch_in, args.batch_out)
    args.out.write_text("".join(json.dumps(p, ensure_ascii=False) + "\n" for p in pairs))
    print(f"build_pairs: {stats}")
    print(f"chosen > rejected: {dict(sorted(kinds.items(), key=lambda kv: -kv[1]))}")
    print(f"-> {len(pairs)} pairs in {args.out}")
    if args.upload:
        upload(args.out)


if __name__ == "__main__":
    main()
