# ai/: Adaption data and training (lane C)

Setup, once per laptop:

```bash
python3 -m venv ai/.venv && source ai/.venv/bin/activate
pip install -r ai/requirements.txt
cp .env.example .env   # then put your own ADAPTION_API_KEY in it
```

Every Adaption job that costs credits is run with `estimate=True` first. Write the estimate in the task's Handoff before you launch it.

Check your key works (lists the hosted models and asks one for "OK"):

```bash
ai/.venv/bin/python ai/smoke.py
```

The safety plan uses `gemma-4-31b-it` (see board/DECISIONS.md).
