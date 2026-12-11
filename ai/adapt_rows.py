"""Adaptive Data: clean, restyle and translate the training rows (task C06).

Run from the repo root with ai/.venv/bin/python, after C05b wrote ai/data/rows.jsonl:

    ai/adapt_rows.py --upload      upload rows.jsonl as a dataset (no credits); id saved in ai/data/adapt_job.json
    ai/adapt_rows.py               price the adaptation (estimate=True, costs nothing); --hindi-share 0.5 to price another mix
    ai/adapt_rows.py --launch      run it (costs credits; ask Jaiv first)
    ai/adapt_rows.py --download    wait, download, keep rows whose fix is unchanged, read the quality scores

The fix in each completion was confirmed by the simulator, so the blueprint forbids changing it, and
--download drops any row whose fix came back different. Output: ai/data/adapted.jsonl
(prompt, completion, language), the training set for C07.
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
ROWS = DATA / "rows.jsonl"
UPLOAD = DATA / "rows_upload.jsonl"
JOB = DATA / "adapt_job.json"
RAW = DATA / "adapted_raw.jsonl"
OUT = DATA / "adapted.jsonl"

NAME = "melasafe-rows-v1"
LANGUAGES = ["hi"]  # DECISIONS 00:10: no languages beyond Hindi and English
SAMPLE_RATE = 0.3  # share of rows that also get a Hindi copy (change with --hindi-share)

BLUEPRINT = """You are a calm crowd-safety advisor for Indian temple festivals, melas and housing-society events.
Each completion is a JSON object with exactly the keys "fix", "why", "volunteer_spots" and "announcements". Keep it valid JSON with the same keys.
Never change the "fix" object (kind, targetId, params, description) or any number, id or coordinate anywhere: they come from a crowd simulator and are proven.
Rewrite "why", the volunteer notes and the announcements in calm, plain words that a volunteer can follow, under 120 words in total. No alarm, no blame.
In a translated row, translate only the text of "why", the notes and the announcements; keep JSON keys, ids, numbers and the fix exactly as they are."""

ADAPT = dict(
    column_mapping={"prompt": "prompt", "completion": "completion"},
    recipe_specification={"recipes": {"prompt_rephrase": False, "deduplication": True, "reasoning_traces": False}},
    brand_controls={"length": "concise", "blueprint": BLUEPRINT},
    training_type="instruction_dataset",
    translate={"languages": LANGUAGES, "sample_rate": SAMPLE_RATE},
)


def adapt_args(hindi_share):
    if hindi_share is None:
        return ADAPT
    if hindi_share <= 0:
        return {k: v for k, v in ADAPT.items() if k != "translate"}
    return {**ADAPT, "translate": {"languages": LANGUAGES, "sample_rate": hindi_share}}


def client():
    load_dotenv(ROOT / ".env")
    key = os.environ.get("ADAPTION_API_KEY", "")
    if not key or key.endswith("..."):
        sys.exit("ADAPTION_API_KEY in .env is missing or still the placeholder.")
    from adaption import Adaption

    return Adaption(timeout=180)


def save_job(**fields):
    job = json.loads(JOB.read_text()) if JOB.exists() else {}
    job.update(fields)
    JOB.write_text(json.dumps(job, indent=2) + "\n")
    return job


def wait_status(c, dataset_id, done=("succeeded", "failed", "awaiting_input"), every_s=30, max_min=240):
    from adaption import APIConnectionError, APITimeoutError, InternalServerError

    deadline = time.monotonic() + max_min * 60
    while True:
        try:
            s = c.datasets.get_status(dataset_id)
            if s.status in done:
                return s
            print(f"{datetime.now().strftime('%H:%M')} {s.status} {s.progress or ''}", flush=True)
        except (APIConnectionError, APITimeoutError, InternalServerError) as e:
            print(f"{datetime.now().strftime('%H:%M')} {type(e).__name__}, retrying", flush=True)
        if time.monotonic() > deadline:
            sys.exit(f"not finished after {max_min} min; run --download again later")
        time.sleep(every_s)


def fix_of(completion):
    try:
        text = completion.strip()
        data = json.loads(text[text.find("{") : text.rfind("}") + 1])
        return json.dumps(data["fix"], sort_keys=True), data
    except (ValueError, KeyError, TypeError, AttributeError):
        return None, None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--upload", action="store_true")
    ap.add_argument("--launch", action="store_true")
    ap.add_argument("--download", action="store_true")
    ap.add_argument("--hindi-share", type=float, default=None, help=f"share of rows with a Hindi copy (default {SAMPLE_RATE}; 0 = English only)")
    args = ap.parse_args()
    c = client()

    if args.upload:
        if JOB.exists() and json.loads(JOB.read_text()).get("dataset_id"):
            sys.exit(f"{JOB.relative_to(ROOT)} already has a dataset; delete it to upload again")
        rows = [json.loads(l) for l in ROWS.read_text().splitlines() if l.strip()]
        UPLOAD.write_text("".join(json.dumps({"id": r["id"], "prompt": r["prompt"], "completion": r["completion"]}, ensure_ascii=False) + "\n" for r in rows))
        up = c.datasets.upload_file(UPLOAD, name=NAME)
        dataset_id = getattr(up, "dataset_id", None) or getattr(up, "id", None)
        save_job(dataset_id=dataset_id, name=NAME, rows=len(rows), uploaded_at=datetime.now(timezone.utc).isoformat())
        status = wait_status(c, dataset_id, max_min=30)
        print(f"uploaded {len(rows)} rows as {dataset_id}, status {status.status}")
        return

    job = json.loads(JOB.read_text())
    dataset_id = job["dataset_id"]

    if args.download:
        status = wait_status(c, dataset_id, done=("succeeded", "failed"))
        print(f"status {status.status}, rows {status.row_count}")
        body = c.datasets.download(dataset_id, file_format="jsonl").read().decode("utf-8")
        RAW.write_text(body)
        originals = {}
        for l in ROWS.read_text().splitlines():
            if l.strip():
                r = json.loads(l)
                originals[r["prompt"]] = fix_of(r["completion"])[0]
        kept, changed, broken = [], 0, 0
        for line in body.splitlines():
            if not line.strip():
                continue
            row = json.loads(line)
            prompt = row.get("enhanced_prompt") or row.get("original_prompt") or ""
            fix, data = fix_of(row.get("enhanced_completion") or "")
            if fix is None:
                broken += 1
                continue
            original = originals.get(row.get("original_prompt") or "") or fix_of(row.get("original_completion") or "")[0]
            if original is not None and fix != original:
                changed += 1
                continue
            kept.append({"prompt": prompt, "completion": json.dumps(data, ensure_ascii=False), "language": row.get("language") or row.get("target_language") or ""})
        OUT.write_text("".join(json.dumps(k, ensure_ascii=False) + "\n" for k in kept))
        print(f"kept {len(kept)}, fix changed {changed}, not JSON {broken} -> {OUT.relative_to(ROOT)}")
        ev = c.datasets.wait_for_evaluation(dataset_id, timeout=3600)
        q = ev.quality
        scores = q.model_dump() if q else None
        save_job(status=status.status, row_count=status.row_count, kept=len(kept), fix_changed=changed, not_json=broken, evaluation_status=ev.status, quality=scores)
        print(f"evaluation {ev.status}: {scores}")
        return

    if args.launch:
        r = c.datasets.adapt(dataset_id, job_specification={"idempotency_key": f"melasafe-c06-{dataset_id}"}, **adapt_args(args.hindi_share))
    else:
        r = c.datasets.adapt(dataset_id, estimate=True, **adapt_args(args.hindi_share))
    print(f"estimate: {r.estimate}, credits: {r.estimated_credits_consumed}, minutes: {r.estimated_minutes}, run: {r.run_id}")
    if args.launch:
        save_job(run_id=r.run_id, estimated_credits=r.estimated_credits_consumed, launched_at=datetime.now(timezone.utc).isoformat())


if __name__ == "__main__":
    main()
