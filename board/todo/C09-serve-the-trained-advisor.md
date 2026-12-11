# C09 Serve the trained advisor

- Lane: C (AI, Adaption, status)
- Depends on: C07
- Files: api/advise.py, ai/serve/README.md
- Owner:
- Started:

## Goal

Use our model in the live app, with the hosted model as backup.

## Interfaces

- Produces: Serve the checkpoint (Hugging Face Inference Endpoint, or llama.cpp on a small VPS such as a Rack'Em server). `/api/advise` uses `ADVISOR_URL` when set, and falls back to the hosted model and then the template plan.

## Done when

- [ ] the live plan shows `model: melasafe-advisor-v1` when the server is up, and still works when it is down

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
