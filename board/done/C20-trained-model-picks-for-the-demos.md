# C20 Our trained model's pick for each demo, made on the laptop and checked live

- Lane: C (Jaiv's Mac: the trained adapter is only there, in ai/data/checkpoint/588c2dca/)
- Depends on: nothing. B43 shows the result in the app.
- Files: scripts/trained-picks/ (new), ai/answer_local.py, src/demos/trainedPicks.json (new)
- Wanted on main by: Thu 17 Dec, 2 PM IST, so B43 and the new video can use it.
- Owner: Jaiv (lane C agent, MacBook)
- Started: Wed 16 Dec 12:42 IST

## Why

Best Use of Adaption is judged on what Adaption made, and today the trained Qwen3.5-4B appears only as a table in ai/results.md. Adaption does not serve fine-tuned models (checked 16 Dec: GET /models lists only platform models), and a 4B model cannot run in the browser or on Vercel. So we run it ahead of time on the laptop for each demo venue, ship its answers as data, and let the simulator check them live in the browser. No Adaption credits are spent.

## Steps

1. A script exports every demo in src/demos/demos.ts (pushkar, kashi-vishwanath, society, example-temple, backtest-elphinstone, backtest-chinnaswamy) as { id, layout, scenario, before }, where `before` comes from the same fast run the training rows used.
2. Build each prompt with `build_prompt` from ai/build_rows.py, exactly as in training. Do not write a new prompt.
3. Answer with `ai/answer_local.py --model Qwen/Qwen3.5-4B --peft ai/data/checkpoint/588c2dca/ --name qwen3.5-4b-melasafe` (add an `--input` option if it only reads the held-out file). Thinking off, as in C08.
4. Match each answer to the simulator's own candidate with `matchCandidate` from ai/eval_fixes.ts. If there is no match, keep the demo with `valid: false`. Do not drop it.
5. Write src/demos/trainedPicks.json: per demo `{ fix, why, valid, model: "Qwen3.5-4B, trained with Adaption AutoScientist (run 588c2dca)", madeOn: <date> }`. Use only the model's own words for `why`, cut to 200 characters.
6. Also record, for each demo, whether the fast run says the pick lowers the score. That goes in the handoff, not the app: the app runs the check itself.

## Rules

- Never edit the model's choice by hand. If its pick is bad on a demo, the app says so, and that is fine.
- Never commit the adapter, the prompts with real plans, or anything under ai/data/.
- One line in ai/results.md: "Demo picks: made on <date> with the same adapter, shown on /demos".

## Risk found by the 16 Dec code review

The model was trained only on layout changes (rows.jsonl has no stagger, holding or meter rows; 851 are widen-gate). On Pushkar only the staggered entry passes the Safer rule (fixit.ts:14-17), so the model's pick on the main demo will probably not help. That is fine to show, but the handoff must say, demo by demo, whether the pick helps, so the coordinator can choose which demo the video and Demo Day use. Also commit the adapter's hash and the decoding settings with the picks, and key each pick by a hash of the layout and scenario.

## Done when

- [x] trainedPicks.json has an entry for every demo, made by the script and not typed
- [x] the script reruns from a clean clone plus the adapter, and gives the same picks (seeded, temperature 0)
- [x] the handoff lists each demo's pick and whether the fast run says it helps

## Handoff

- Wed 16 Dec 13:15 (Jaiv's lane C agent, MacBook). Done; picks are in `src/demos/trainedPicks.json` for all 12 demos on /demos.
- How it was made: `MLX_PY=<venv>/bin/python scripts/trained-picks/run.sh` (header says how to make the venv). Steps: `export.ts` (each demo's drawn layout and scenario, and the training rows' fast run on the layout the demo runs, with its baked buildings), `prompts.py` (`build_prompt` from ai/build_rows.py, unchanged), `ai/answer_local.py --input ... --until why` (new options; the default held-out run is unchanged), `finish.ts` (`matchCandidate` from ai/eval_fixes.ts, then a fast run with the pick). Work files go to `ai/data/trained-picks/` (now in .gitignore). About 12 minutes on the MacBook, 7 of them the model. No Adaption call.
- Same picks on a rerun: the model step was run twice; the two answer files are byte-identical (greedy, temperature 0, thinking off, stop once the fix and its why are complete, 400 tokens at most). The JSON records the adapter's sha256 (265209c8...), the base model's revision (Qwen/Qwen3.5-4B@851bf6e8...) and the mlx-lm version.
- Each pick has `key` = `pickKey(layout, scenario)` from `src/demos/trainedPicks.ts` (cyrb53 over JSON with sorted keys, of the demo's drawn layout and its `scenario` from demos.ts). B43: show the row only while `pickKey(<the app's layout>, <the app's scenario>) === pick.key`; `trainedPick(demoId)` reads the file.
- **`why` is not safe to show as fact.** The model writes "In the simulator, time at crush risk from 12.6 to 4.1 min..." in almost every why: those numbers are its guess, not a run. B43 should not show `why`, or show it only as "the model's own words (its numbers are a guess)". The app's own check gives the real numbers.
- **Model and memory (coordinator's ask, Wed 16 Dec 15:00):** the picks come from the full-precision model, the same setup as the held-out test: the bf16 base (`Qwen/Qwen3.5-4B`, config dtype bfloat16, no quantization) with the LoRA merged into the weights by `merge_peft`. No 4-bit copy was used. Measured with `/usr/bin/time -l` on the model step alone, with nothing else running: 272 s wall for all 12 demos (load included), **peak memory footprint 12.8 GB** (max resident set 1.7 GB; MLX holds the weights in unified memory), and swap use rose from 4.7 GB to 7.9 GB of 9.2 GB on this 16 GB Mac. That third run's answers are byte-identical to the first two. Earlier runs took about 6 to 7 minutes because other work ran beside them (headless Chrome checks during the first, a pre-push `npm run check` during the second), with the same answers. While `answer_local.py` runs, start nothing heavy (no `npm run check`, vitest or browser checks).
- Bug fixed on the way: importing `matchCandidate` ran ai/eval_fixes.ts's command-line block too (it overwrote the answers). That block now runs only when the file is the script being run.

| Demo | The model picked | Fits a change the simulator can make | Fast run: lowers the score? |
| --- | --- | --- | --- |
| backtest-elphinstone | Widen the South exit stairs from 2.1 m to 8.4 m | yes | yes, 32% lower |
| backtest-elphinstone-wider | Widen the South exit stairs from 4.2 m to 8.4 m | yes | yes, 8% lower |
| backtest-elphinstone-held | Widen the North exit stairs from 4.2 m to 8.4 m | yes | yes, 18% lower |
| backtest-chinnaswamy | Stagger arrivals over 6 hours | no (not a layout change; the model was trained on layout changes only) | no change to check |
| society | One-way on the gate road | no (no such candidate) | no change to check |
| pushkar | One-way on Pushkar Merta Highway | no (no such candidate) | no change to check |
| kashi-vishwanath | Stagger arrivals over 40 minutes | no (not a layout change) | no change to check |
| example-temple | Widen the Main gate from 4 m to 16 m | yes | yes, 93% lower |
| rath-yatra-temple | One-way Main Road, west | yes | no (score 3981 to 3993) |
| durga-visarjan-ground | One-way Main Road, west | yes | no (146 to 157) |
| durga-puja-lane | Widen Gate 2 from 5 m to 20 m | yes | no (3282 to 3847) |
| ganga-aarti-ghat | One-way Main Road, west | yes | yes, 2% lower |

- **For the coordinator (video and Demo Day):** the example temple is the clear demo (the pick cuts the score by 93%), then the Elphinstone back-test (32%). On Pushkar and Kashi the pick does not fit at all, as the code review expected.

## Result

The trained Qwen3.5-4B's pick for all 12 demos is in src/demos/trainedPicks.json, made by scripts/trained-picks/run.sh on the MacBook (same answers on a rerun); it helps on 5 of 12 in the fast run, best on the example temple (93%).
