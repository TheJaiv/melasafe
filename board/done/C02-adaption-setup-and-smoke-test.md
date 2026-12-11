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

- [x] `python ai/smoke.py` prints a reply
- [x] chosen model written in DECISIONS.md

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 20:16: `ai/smoke.py` written. It loads `.env` from the repo root, refuses the `pt_live_...` placeholder, lists hosted models (`client.models.list(type="hosted")`), then calls `deepseek-v4-flash` with "Say OK". Never prints the key.
- Blocked: `.env` on Jaiv's MacBook still has the placeholder key. Waiting for Jaiv to paste his own key into `.env`.
- Fri 20:35: key in. Smoke test passes (`deepseek-v4-flash` says OK). Nine hosted models listed. Compared six on a Hindi JSON plan prompt; picked `gemma-4-31b-it`, recorded in DECISIONS.md.
- Gotcha for C03: the Responses API has no JSON mode, and the reasoning models (qwen, glm, deepseek) spend their output tokens thinking. Stick to the Gemma models and strip ```json fences before parsing.

## Result

Adaption works from Python with our key; the safety plan uses `gemma-4-31b-it` (backup `gemma-4-26b-a4b-it`).
