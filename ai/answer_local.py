"""Answer the held-out prompts with a model run on this Mac (task C08), for models Adaption does not host.

Needs mlx-lm (Apple silicon), in its own environment so ai/.venv stays light:
    uv venv --python 3.12 <venv> && VIRTUAL_ENV=<venv> uv pip install mlx-lm
    <venv>/bin/python ai/answer_local.py --model Qwen/Qwen3.5-4B --name qwen3.5-4b-base
    <venv>/bin/python ai/answer_local.py --model Qwen/Qwen3.5-4B --peft ai/data/checkpoint/<run>/ --name qwen3.5-4b-melasafe

Writes ai/data/answers_<name>.jsonl ({id, text}), which ai/eval_fixes.py then scores like any other advisor.
Each prompt goes through the model's chat template as one user turn, with thinking turned off where the
template supports it. Generation stops as soon as the "fix" object is complete (it is the first key of the JSON),
or after MAX_TOKENS; the evaluator reads only the fix.
"""

import argparse
import json
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "ai" / "data"
MAX_TOKENS = 300


def merge_peft(model, folder: Path):
    """Add a PEFT LoRA adapter into the base weights: W += (alpha / r) * B @ A, for every adapted layer.
    PEFT names end like 'layers.3.self_attn.q_proj'; the mlx module with the same ending gets the change."""
    import re

    import mlx.core as mx

    config = json.loads((folder / "adapter_config.json").read_text())
    scale = config["lora_alpha"] / config["r"]
    tensors = mx.load(str(folder / "adapter_model.safetensors"))
    modules = dict(model.named_modules())
    merged = 0
    for key in sorted(k for k in tensors if k.endswith("lora_A.weight")):
        base = key[: -len(".lora_A.weight")]
        tail = re.search(r"layers\.\d+\..*$", base).group(0)
        names = [n for n in modules if n.endswith(tail) and (n == tail or n[: -len(tail)].endswith("."))]
        if len(names) != 1:
            raise SystemExit(f"no single mlx module for {tail}: {names[:3]}")
        linear = modules[names[0]]
        delta = scale * (tensors[base + ".lora_B.weight"] @ tensors[key])
        if delta.shape != linear.weight.shape:
            raise SystemExit(f"{tail}: adapter {delta.shape} does not fit weight {linear.weight.shape}")
        linear.weight = (linear.weight.astype(mx.float32) + delta).astype(linear.weight.dtype)
        merged += 1
    mx.eval(model.parameters())
    print(f"merged {merged} LoRA layers from {folder} (scale {scale})", flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--model", required=True, help="Hugging Face id or local path of the base model")
    ap.add_argument("--adapter", help="LoRA adapter folder in mlx-lm format to apply on top")
    ap.add_argument("--peft", help="LoRA adapter folder in Hugging Face PEFT format (AutoScientist's download), merged into the weights")
    ap.add_argument("--name", required=True, help="source name in results.md; answers go to answers_<name>.jsonl")
    ap.add_argument("--limit", type=int, default=0)
    args = ap.parse_args()

    import sys

    sys.path.insert(0, str(ROOT / "ai"))
    from eval_fixes import fix_object
    from mlx_lm import load, stream_generate
    from mlx_lm.sample_utils import make_sampler

    model, tokenizer = load(args.model, adapter_path=args.adapter) if args.adapter else load(args.model)
    if args.peft:
        merge_peft(model, Path(args.peft))
    rows = [json.loads(l) for l in (DATA / "heldout.jsonl").read_text().splitlines() if l.strip()]
    if args.limit:
        rows = rows[: args.limit]
    out = DATA / f"answers_{args.name}.jsonl"
    done = {json.loads(l)["id"] for l in out.read_text().splitlines() if l.strip()} if out.exists() else set()
    sampler = make_sampler(temp=0.0)
    started = time.time()
    with out.open("a") as f:
        for i, r in enumerate(rows):
            if r["id"] in done:
                continue
            messages = [{"role": "user", "content": r["prompt"]}]
            try:
                prompt = tokenizer.apply_chat_template(messages, add_generation_prompt=True, tokenize=False, enable_thinking=False)
            except TypeError:  # a template without the thinking switch
                prompt = tokenizer.apply_chat_template(messages, add_generation_prompt=True, tokenize=False)
            text = ""
            for part in stream_generate(model, tokenizer, prompt=prompt, max_tokens=MAX_TOKENS, sampler=sampler):
                text += part.text
                if '"fix"' in text and text.rstrip().endswith("}") and fix_object(text) is not None:
                    break
            f.write(json.dumps({"id": r["id"], "text": text}, ensure_ascii=False) + "\n")
            f.flush()
            if (i + 1) % 10 == 0:
                print(f"{i + 1} of {len(rows)} in {time.time() - started:.0f} s", flush=True)
    print(f"wrote {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
