#!/usr/bin/env bash
# Our trained model's pick for each demo (task C20), made on a Mac and shipped as src/demos/trainedPicks.json.
#
# Needs, besides a clean clone with `npm install` and ai/.venv:
#   - the adapter Adaption's AutoScientist trained (run 588c2dca), downloaded to ai/data/checkpoint/588c2dca/
#     (never committed);
#   - mlx-lm (Apple silicon) in its own venv:  uv venv --python 3.12 <venv> && VIRTUAL_ENV=<venv> uv pip install mlx-lm
# Run from the repo root:
#   MLX_PY=<venv>/bin/python scripts/trained-picks/run.sh
#
# Same adapter, base model and mlx-lm give the same picks: decoding is greedy (temperature 0), thinking off.
# Work files go to ai/data/trained-picks/ (never committed). No Adaption call, no credits.
set -euo pipefail

MLX_PY="${MLX_PY:?set MLX_PY to the python of a venv with mlx-lm}"
ADAPTER="ai/data/checkpoint/588c2dca"
BASE="Qwen/Qwen3.5-4B"
MAX_TOKENS=400
WORK="ai/data/trained-picks"
mkdir -p "$WORK"

echo "1. demos and their fast runs" >&2
npx tsx scripts/trained-picks/export.ts "$WORK/demos.jsonl"

echo "2. prompts, as in training" >&2
ai/.venv/bin/python scripts/trained-picks/prompts.py "$WORK/demos.jsonl" "$WORK/prompts.jsonl"

echo "3. answers from the trained model" >&2
"$MLX_PY" ai/answer_local.py --model "$BASE" --peft "$ADAPTER/" --name qwen3.5-4b-melasafe \
  --input "$WORK/prompts.jsonl" --out "$WORK/answers.jsonl" --until why --fresh --max-tokens "$MAX_TOKENS"

"$MLX_PY" - "$ADAPTER" "$BASE" "$MAX_TOKENS" > "$WORK/meta.json" <<'PY'
import hashlib, json, sys
from datetime import date
from pathlib import Path

import mlx.core as mx
import mlx_lm
from huggingface_hub.constants import HF_HUB_CACHE

adapter, base, max_tokens = Path(sys.argv[1]), sys.argv[2], int(sys.argv[3])
ref = Path(HF_HUB_CACHE) / ("models--" + base.replace("/", "--")) / "refs" / "main"
revision = ref.read_text().strip() if ref.exists() else "unknown"
print(json.dumps({
    "model": "Qwen3.5-4B, trained with Adaption AutoScientist (run 588c2dca)",
    "madeOn": date.today().isoformat(),
    "adapterSha256": hashlib.sha256((adapter / "adapter_model.safetensors").read_bytes()).hexdigest(),
    "baseModel": f"{base}@{revision}",
    "decoding": {"temperature": 0, "maxTokens": max_tokens, "thinking": False, "stop": "once the fix and its why are complete",
                 "mlxLm": mlx_lm.__version__, "mlx": mx.__version__},
    "note": "Made ahead of time on a laptop by scripts/trained-picks/run.sh; the app checks each pick live with the simulator. "
            "`why` is the model's own words: any number in it is the model's guess, not a simulator result.",
}, indent=2))
PY

echo "4. match to the simulator's candidates and check with a fast run" >&2
npx tsx scripts/trained-picks/finish.ts "$WORK/demos.jsonl" "$WORK/answers.jsonl" "$WORK/meta.json" | tee "$WORK/report.md"
