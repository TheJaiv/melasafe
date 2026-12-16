# C07a Preference pairs from the simulator

- Lane: C (AI)
- Depends on: C05c
- Files: ai/build_pairs.py, ai/data/pairs.jsonl, ai/README.md
- Owner: Jaiv (lane C agent, MacBook)
- Started: Sat 12 Dec 09:22 IST

## Goal

Split from C07 so the training data is ready the moment C06 finishes. DECISIONS 00:10: C07 trains on simulator-verified preference pairs (chosen = the simulator's best fix, rejected = a worse fix it scored for the same venue), with DPO. These pairs come straight from the C05c batch and need nothing from C06.

## Interfaces

- `ai/build_pairs.py` reads `batch_in.jsonl` and `batch_out.jsonl` (git-ignored, on Jaiv's MacBook) and writes `ai/data/pairs.jsonl`: {prompt, chosen, rejected, ...}. Prompts are the same text as `rows.jsonl`, so C08's held-out test asks the model what it was trained on. Held-out events (the 10% in `heldout.jsonl`) give no pairs.
- A pair is kept only when the rejected fix scores at least 2% of the starting score worse than the chosen one, so the preference is clear.
- Upload (free) as a raw preference dataset: `datasets.upload_file(path, processing_mode="raw", column_mapping={"prompt", "chosen", "rejected"})`.

## Done when

- [x] `pairs.jsonl` committed, with the count and kind mix in the Handoff
- [x] uploaded as a raw preference dataset, id in `ai/data/train_job.json`

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 09:24: 2,154 pairs from 1,291 training venues (195 too close to call, dropped). Chosen kinds: widen-gate 1,444, add-exit 243, one-way-road 242, split-entry-exit 114, move-parking 62, move-dropoff 48, close-lane 1. In 239 pairs widen-gate is the rejected answer. Checked: every prompt and chosen completion is the same text as its row in `rows.jsonl`, and no held-out event gives a pair. Uploaded raw as `df56f476-275f-4ae9-91ee-bd3ff9a726ec` (status succeeded, no credits).
- For C07: `autoscientist.create` has no `estimate` option, so there is no price before launch; `recommend_hyperparams` (free) gives LoRA r 16, 1 epoch, lr 1e-5 for both Qwen/Qwen3.5-4B and -9B. Both offer DPO. The prompts (about 3,500 characters) fit any of the offered context lengths.

## Result

Done Sat 09:24. `ai/data/pairs.jsonl` (2,154 pairs) is committed and uploaded as a raw preference dataset; C07 can launch on it as soon as Jaiv approves.
