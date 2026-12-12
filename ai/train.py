"""AutoScientist: train our own small advisor (task C07).

Run from the repo root with ai/.venv/bin/python:

    ai/train.py --upload      upload ai/data/adapted.jsonl (C06, fix checked unchanged) raw, no credits
    ai/train.py --launch      start the run (costs credits; AutoScientist shows no price first, so ask Jaiv)
    ai/train.py               show the run's status and best win rate
    ai/train.py --wait        wait for the run to end, then record the result in ai/data/train_job.json
    ai/train.py --download    download the best checkpoint to ai/data/checkpoint/ (git-ignored)

The run is supervised (instruction) training on C06's restyled English and Hindi rows, whose fixes are
the simulator's best. DPO on C07a's simulator pairs was the first choice, but AutoScientist needs at least
12,000 preference rows for it and the pairs are 2,154 (DECISIONS 00:10: "otherwise SFT").
"""

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "ai" / "data"
JOB = DATA / "train_job.json"
CHECKPOINT = DATA / "checkpoint"

ADAPTED = DATA / "adapted.jsonl"
NAME = "melasafe-adapted-v1"
MODEL = "Qwen/Qwen3.5-4B"  # small, offered for full and LoRA training; Qwen3.5-0.8B is not offered


def client():
    load_dotenv(ROOT / ".env")
    from adaption import Adaption

    return Adaption(timeout=180)


def job():
    return json.loads(JOB.read_text()) if JOB.exists() else {}


def save(**fields):
    j = job()
    j.update(fields)
    JOB.write_text(json.dumps(j, indent=2, default=str) + "\n")
    return j


def show(run):
    print(
        f"{datetime.now().strftime('%H:%M')} {run.id} {run.status}: iteration {run.iterations_completed:g} of {run.max_iterations:g}, "
        f"best win rate {run.best_win_rate}, target {run.target_win_rate}, model {run.model}"
        + (f", error {run.error}" if run.error else ""),
        flush=True,
    )


def record(run):
    save(
        run_status=run.status,
        model=run.model,
        iterations_completed=run.iterations_completed,
        max_iterations=run.max_iterations,
        target_win_rate=run.target_win_rate,
        best_win_rate=run.best_win_rate,
        alignment_dpo_fraction=run.alignment_dpo_fraction,
        best_hyperparams=run.best_hyperparams.model_dump(exclude_none=True) if run.best_hyperparams else None,
        download_available=run.download_available,
        error=run.error,
        checked_at=datetime.now(timezone.utc).isoformat(),
    )


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--upload", action="store_true")
    ap.add_argument("--launch", action="store_true")
    ap.add_argument("--wait", action="store_true")
    ap.add_argument("--download", action="store_true")
    args = ap.parse_args()
    c = client()
    j = job()

    if args.upload:
        rows = [json.loads(l) for l in ADAPTED.read_text().splitlines() if l.strip()]
        up = c.datasets.upload_file(ADAPTED, name=NAME, processing_mode="raw", column_mapping={"prompt": "prompt", "completion": "completion"})
        dataset_id = getattr(up, "dataset_id", None) or getattr(up, "id", None)
        status = c.datasets.wait_for_completion(dataset_id, timeout=1800)
        save(train_dataset_id=dataset_id, train_name=NAME, train_rows=len(rows), train_status=status.status)
        print(f"uploaded {len(rows)} rows as {dataset_id}, status {status.status}")
        return

    if args.launch:
        if j.get("run_id"):
            sys.exit(f"{JOB.relative_to(ROOT)} already has run {j['run_id']}; remove run_id to start another")
        dataset_id = j["train_dataset_id"]
        run = c.autoscientist.create(
            dataset_id=dataset_id,
            model=MODEL,
            training_method="instruction",
            # Column names after a raw ingest (the platform renames prompt and completion).
            column_mapping={"prompt": "original_prompt", "completion": "original_completion"},
            idempotency_key=f"melasafe-c07-{dataset_id}",
        )
        save(run_id=run.id, launched_at=datetime.now(timezone.utc).isoformat())
        record(run)
        show(run)
        return

    run_id = j["run_id"]
    if args.wait:
        from adaption import APIConnectionError, APITimeoutError, InternalServerError

        while True:
            try:
                run = c.autoscientist.get(run_id)
                record(run)
                show(run)
                if run.status in ("succeeded", "failed", "cancelled"):
                    break
            except (APIConnectionError, APITimeoutError, InternalServerError) as e:
                print(f"{datetime.now().strftime('%H:%M')} {type(e).__name__}, retrying", flush=True)
            time.sleep(300)
        return

    if args.download:
        run = c.autoscientist.get(run_id)
        if not run.download_available:
            sys.exit(f"no checkpoint to download yet (status {run.status})")
        CHECKPOINT.mkdir(parents=True, exist_ok=True)
        out = CHECKPOINT / f"{run_id}.tar.gz"
        c.autoscientist.download(run_id).write_to_file(out)
        save(checkpoint=str(out.relative_to(ROOT)), checkpoint_bytes=out.stat().st_size)
        print(f"downloaded {out.relative_to(ROOT)} ({out.stat().st_size:,} bytes)")
        return

    run = c.autoscientist.get(run_id)
    record(run)
    show(run)


if __name__ == "__main__":
    main()
