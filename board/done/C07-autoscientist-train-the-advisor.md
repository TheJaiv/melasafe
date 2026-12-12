# C07 AutoScientist: train the advisor

- Lane: C (AI, Adaption, status)
- Depends on: C07a (the simulator pairs; DECISIONS 00:10 trains on pairs, so C06's adapted rows are not needed for this run)
- Files: ai/train.py
- Owner: Jaiv (lane C agent, MacBook)
- Started: Sat 12 Dec 09:30 IST

## Goal

Train our own small advisor model with Adaption AutoScientist.

## Interfaces

- Produces: `autoscientist.create` with the adapted dataset, `training_method="instruction"`, model `Qwen/Qwen3.5-0.8B` (or `meta-llama/Llama-3.2-3B-Instruct` if rows allow). Estimate first, then launch as early as possible (target: Saturday morning). Poll and record `best_win_rate`. Download the best checkpoint (keep it out of git).

## Done when

- [x] run id and best_win_rate in DECISIONS.md
- [x] checkpoint downloaded

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 00:30, lane C notes before claiming (nothing run, no credits):
  - AutoScientist offers preference training: `autoscientist.create(..., training_method="alignment")` trains DPO only by default (`alignment_dpo_fraction` below 1 adds a supervised stage first). The dataset must be a preference dataset.
  - Our own simulator-verified pairs can go in directly: `datasets.upload_file(path, processing_mode="raw", column_mapping={"prompt": "prompt", "chosen": "chosen", "rejected": "rejected"})`. A raw dataset is not adapted, so C06's restyle and translation apply to the instruction rows, not to the pairs.
  - Pairs: chosen = completion with the simulator's best fix; rejected = the same venue's runner-up fix from `batch_out.jsonl` (up to 3 kinds per venue). Venues with only one fix give no pair.
  - Base models offered (`autoscientist.list_models()`): Qwen/Qwen3.5-2B, -4B, -9B, Qwen3.6-27B, gemma-3-4b-pt, gemma-4-31B-it, Llama-3.3-70B, gpt-oss-20b and others. Qwen3.5-0.8B is not offered; Qwen/Qwen3.5-4B is the nearest small one.
  - Estimate first and show Jaiv before launching.
- Sat 09:32: Jaiv approved the launch (09:30, no price shown, since `autoscientist.create` has no estimate). DPO on C07a's pairs was refused before anything ran: "Alignment (DPO) AutoScientist requires at least 12,000 preference rows. Current effective size is 2,154." Nothing was billed. Going with SFT, the DECISIONS 00:10 fallback: instruction training of Qwen/Qwen3.5-4B on C06's restyled English and Hindi rows once C06's download has checked every fix is unchanged (`ai/train.py --upload`, then `--launch`). Gotcha: after a raw upload the platform renames the columns to `original_prompt` / `original_completion` (and keeps `chosen` / `rejected`); a column_mapping with the old names is rejected.
- DPO later would need about 12,000 simulator pairs: the batch keeps only the best 3 fix kinds per venue, so it would mean a new batch that saves every candidate's score (about 4 h on this Mac), then DPO starting from the SFT checkpoint (`warm_start`). Not started; for Jaiv to decide.
- Sat 10:05: launched. C06's checked rows (`ai/data/adapted.jsonl`, 2,582 rows, English and Hindi) uploaded raw as `1699e913-8b80-4717-a97c-c9797e457e18`; AutoScientist run `588c2dca-4a9b-46bb-a63e-f1bdd88bad0b`: instruction (SFT) training of Qwen/Qwen3.5-4B, up to 3 iterations, target win rate 0.7. `ai/train.py --wait` polls every 5 min on Jaiv's MacBook and writes the status into `ai/data/train_job.json`. If this session stops: `ai/.venv/bin/python ai/train.py` shows the status; when it succeeds, `--download` (checkpoint is git-ignored), then write run id and best_win_rate in DECISIONS and tick the boxes.
- Sat 11:22: succeeded at 11:21 after 3 iterations; best win rate 0.4975 (target 0.7). Best settings: LoRA r 32, alpha 64, 4 epochs, lr 2e-4, on q/k/v/o and the MLP projections of the language model. Checkpoint downloaded (Jaiv approved): `ai/data/checkpoint/588c2dca-...tar.gz`, 161 MB, a PEFT LoRA adapter for Qwen3.5-4B (git-ignored). C08 runs it on this Mac with mlx-lm (`ai/answer_local.py --peft`).

## Result

Done Sat 11:22. AutoScientist run `588c2dca-4a9b-46bb-a63e-f1bdd88bad0b`, Qwen/Qwen3.5-4B, SFT on 2,582 simulator-checked rows (English and Hindi); AutoScientist's own win rate 0.4975 (its judge comparing whole answers with the untrained model's; its target was 0.7, not reached). The test that counts is C08's: our model's fix lowers the simulated risk in 81% of 126 unseen venues, untrained 27%, the widen-a-gate rule 75% (p = 0.2). The model runs offline, not in the app.
