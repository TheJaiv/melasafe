# C03 /api/advise safety plan

- Lane: C (AI, Adaption, status)
- Depends on: C02
- Files: api/advise.py, api/plan_prompt.py, api/fallback.py, requirements.txt, ai/test_advise.py
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 20:37 IST

## Goal

Turn simulation results into a calm safety plan in Hindi or English.

## Interfaces

- Consumes: `AdviseRequest`, `SafetyPlan` (mirror them as Python TypedDicts)
- Produces: Vercel Python function `POST /api/advise` taking `AdviseRequest` JSON and returning `SafetyPlan` JSON. The prompt includes the metrics, the bands, the fix (if any) and a short layout summary (gates, roads, drop-off, parking with their ids and positions), and asks for JSON only. Validate the JSON; retry once; on any failure return `fallback.build_plan(req)`, a template plan from the metrics with `model: "fallback"`. Timeout 20 s. Root `requirements.txt` lists what Vercel installs.

## Done when

- [x] `python -m pytest ai/test_advise.py` covers the fallback and the JSON validation (25 tests)
- [x] the deployed `/api/advise` returns a plan for the example in Hindi and in English (checked locally with `python api/advise.py`, Hindi 7 s and English 14 s from `gemma-4-31b-it`; Vercel is not connected yet, HUMANS.md H01. Re-check on the live URL.)
- [x] no API key in code or logs (the function logs only model, language and the failure type)

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Done. File change from the task: the helpers live in `ai/advisor/` (`plan_prompt.py`, `fallback.py`, `plan.py`, `contracts.py`), not in `api/`. Vercel turns every `.py` in `api/` into a function, so `api/advise.py` is the only file there; it adds `ai/` to `sys.path`. `vercel.json` bundles `ai/advisor/**` into the function and keeps `node_modules`, `src` and data out.
- Local run: `ai/.venv/bin/python api/advise.py` serves `http://127.0.0.1:8787/api/advise` with the key from `.env`. Example body: `ai/fixtures/advise_example.json` (made-up test metrics).
- Budget: 20 s for the model, one retry only if 4 s or more are left, then the template. `ADVISOR_MODEL` env var overrides the model (default `gemma-4-31b-it`).
- Fallback templates are English and Hindi. mr, gu, ta and bn get the English template with `language: "en"`; the model path handles all six.
- To check after the Vercel deploy: `ADAPTION_API_KEY` set in Vercel, then POST the fixture with `"language": "hi"` and `"en"` to `<live>/api/advise` and look for `model: "adaption:gemma-4-31b-it"`. If it says `fallback`, read the function log line `advise: fallback after ...`.

- Fri 21:12: live check. `POST https://melasafe-woad.vercel.app/api/advise` with the fixture returns 200 in under 0.5 s in Hindi and English, `model: "fallback"` because `ADAPTION_API_KEY` is not in Vercel yet. Once it is, re-check for `model: "adaption:gemma-4-31b-it"`.

## Result

`POST /api/advise` returns a SafetyPlan from `gemma-4-31b-it` in the asked language, validated, with a template plan (`model: "fallback"`) whenever the model fails or is slow.
