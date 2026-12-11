"""Smoke test: can we call Adaption with our key? (task C02)

Run from the repo root:  ai/.venv/bin/python ai/smoke.py
Reads ADAPTION_API_KEY from .env. Never prints the key.
"""

import os
import sys
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

key = os.environ.get("ADAPTION_API_KEY", "")
if not key or key.endswith("..."):
    sys.exit("ADAPTION_API_KEY in .env is missing or still the placeholder. Put your own key in .env.")

from adaption import Adaption  # noqa: E402  (import after the key check, for a clearer error)

client = Adaption(timeout=60)

models = client.models.list(type="hosted")
print("Hosted models for this key:")
for m in models.data:
    name = f" ({m.display_name})" if m.display_name else ""
    print(f"  {m.id}{name}")

reply = client.responses.create(model="deepseek-v4-flash", input="Say OK")
print()
print("model:", reply.model)
print("reply:", reply.output_text.strip())
