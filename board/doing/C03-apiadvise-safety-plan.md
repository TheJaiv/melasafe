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

- [ ] `python -m pytest ai/test_advise.py` covers the fallback and the JSON validation
- [ ] the deployed `/api/advise` returns a plan for the example in Hindi and in English
- [ ] no API key in code or logs

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
