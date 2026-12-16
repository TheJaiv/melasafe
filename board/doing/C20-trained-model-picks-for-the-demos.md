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

- [ ] trainedPicks.json has an entry for every demo, made by the script and not typed
- [ ] the script reruns from a clean clone plus the adapter, and gives the same picks (seeded, temperature 0)
- [ ] the handoff lists each demo's pick and whether the fast run says it helps
