"""Step 2 of scripts/trained-picks/run.sh (task C20): the prompt for each demo, made exactly as the training rows were.

Run: ai/.venv/bin/python scripts/trained-picks/prompts.py <demos.jsonl> <prompts.jsonl>

Uses build_prompt from ai/build_rows.py (the training prompt) on each demo's drawn layout, scenario and fast run.
Writes {id, prompt} lines, which ai/answer_local.py reads with --input.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "ai"))

from build_rows import build_prompt  # noqa: E402


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    demos = [json.loads(line) for line in Path(sys.argv[1]).read_text().splitlines() if line.strip()]
    with Path(sys.argv[2]).open("w") as f:
        for d in demos:
            f.write(json.dumps({"id": d["id"], "prompt": build_prompt(d["layout"], d["scenario"], d["before"])}, ensure_ascii=False) + "\n")
    print(f"wrote {len(demos)} prompts to {sys.argv[2]}")


if __name__ == "__main__":
    main()
