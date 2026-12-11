# C02 Adaption setup and smoke test

- Lane: C (AI, Adaption, status)
- Depends on: none
- Files: ai/smoke.py, ai/README.md
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 20:14 IST

## Goal

Prove we can call Adaption from Python with our key.

## Interfaces

- Produces: `ai/smoke.py` loads `.env`, calls `client.responses.create(model="deepseek-v4-flash", input="Say OK")` and prints the text and the model. List the models with `client.models.list()` and record which one we use for the plan in DECISIONS.md.

## Done when

- [ ] `python ai/smoke.py` prints a reply
- [ ] chosen model written in DECISIONS.md

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
