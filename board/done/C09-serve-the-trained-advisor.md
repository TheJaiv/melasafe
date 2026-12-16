# C09 Serve the trained advisor

- Lane: C (AI, Adaption, status)
- Depends on: C07
- Files: api/advise.py, ai/serve/README.md
- Owner: Jaiv (lane C agent)
- Started: Sat 16:35

## Goal

Use our model in the live app, with the hosted model as backup.

## Interfaces

- Produces: Serve the checkpoint (Hugging Face Inference Endpoint, or llama.cpp on a small VPS such as a Rack'Em server). `/api/advise` uses `ADVISOR_URL` when set, and falls back to the hosted model and then the template plan.

## Done when

- [ ] the live plan shows `model: melasafe-advisor-v1` when the server is up, and still works when it is down

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Sat 16:35: checked whether Adaption can host the fine-tuned model behind one API call (the condition in DECISIONS 00:10 "Cuts"). SDK 0.21.0: AutoScientist has `download` only, no deploy; `models.list(type='hosted')` gives 10 hosted models and none is ours (run 588c2dca); `stacks` serve hosted models only. So the cut applies. Hugging Face endpoints or a VPS would need Jaiv's accounts and money, and the deck says the trained model runs offline, not in the app.

## Result

Cut (DECISIONS 00:10): offline evaluation only, done as C08 (`ai/results.md`, 81% of 126 held-out venues). Adaption cannot host our fine-tuned model, so `/api/advise` keeps the hosted model and the template plan; the trained model is not in the product.
