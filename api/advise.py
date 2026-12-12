"""POST /api/advise: AdviseRequest JSON in, SafetyPlan JSON out (task C03).

Vercel Python function. The plan comes from an Adaption hosted model; if the
model fails, is slow (20 s budget, one retry) or answers badly, the response
is a template plan from the metrics with model "fallback". Never a 5xx for that.

Local run (reads .env):  ai/.venv/bin/python api/advise.py   ->  http://127.0.0.1:8787/api/advise
"""

import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

# Shared code lives in ai/advisor, outside api/, so Vercel does not turn it into functions.
ROOT = Path(__file__).resolve().parent.parent
if str(ROOT / "ai") not in sys.path:
    sys.path.insert(0, str(ROOT / "ai"))

from advisor.fallback import build_plan  # noqa: E402
from advisor.limits import Limiter, TTLCache, ai_enabled, body_key, client_ip  # noqa: E402
from advisor.plan import RequestError, check_request, make_plan  # noqa: E402

MODEL = os.environ.get("ADVISOR_MODEL", "gemma-4-31b-it")
TIMEOUT_S = 20
TIMEOUT_WITH_EVENT_PLAN_S = 35  # the event plan (C11) or traffic texts (C15) make the answer about twice as long
MAX_BODY_BYTES = 2_000_000
MAX_OUTPUT_TOKENS = 1500

# C14: the endpoint is public, so cap what it can spend (see ai/advisor/limits.py).
PER_IP_PER_HOUR = 20
PER_INSTANCE_PER_HOUR = 300
LIMITER = Limiter(PER_IP_PER_HOUR, PER_INSTANCE_PER_HOUR)
CACHE = TTLCache(ttl_s=600)


def ask_adaption(instructions: str, text: str, timeout: float, max_tokens: int = MAX_OUTPUT_TOKENS):
    from adaption import Adaption  # reads ADAPTION_API_KEY from the environment

    client = Adaption(timeout=timeout, max_retries=0)
    reply = client.responses.create(
        model=MODEL,
        instructions=instructions,
        input=text,
        max_output_tokens=max_tokens,
        temperature=0.3,
        store=False,
    )
    return reply.output_text, f"adaption:{MODEL}"


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY_BYTES:
            return self._send(400, {"error": "send an AdviseRequest as JSON"})
        raw = self.rfile.read(length)
        try:
            req = check_request(json.loads(raw))
        except RequestError as e:
            return self._send(400, {"error": str(e)})
        except ValueError:
            return self._send(400, {"error": "body is not valid JSON"})

        key = body_key(raw)
        cached = CACHE.get(key)
        if cached is not None:
            print(f"advise: {cached['model']} {cached['language']} (cache)", flush=True)
            return self._send(200, cached)
        if not ai_enabled():
            return self._template(req, "template (AI paused)")
        if not LIMITER.allow(client_ip(self.headers, self.client_address[0] if self.client_address else "")):
            return self._template(req, "template (limit reached)")

        if req.get("eventPlan") or req.get("trafficPlan") or req.get("slots"):
            plan, note = make_plan(req, lambda i, t, s: ask_adaption(i, t, s, 3 * MAX_OUTPUT_TOKENS), TIMEOUT_WITH_EVENT_PLAN_S)
        else:
            plan, note = make_plan(req, ask_adaption, TIMEOUT_S)
        # Log what happened, never the key or the request body.
        print(f"advise: {plan['model']} {plan['language']} ({note})", flush=True)
        if plan["model"] != "fallback":
            CACHE.put(key, plan)  # only real model answers: a fallback should not hide a recovery
        self._send(200, plan)

    def _template(self, req, model: str):
        plan = dict(build_plan(req), model=model)
        print(f"advise: {model} {plan['language']}", flush=True)
        self._send(200, plan)

    def do_GET(self):
        self._send(405, {"error": "POST an AdviseRequest to this URL"})

    def _send(self, status: int, body: dict):
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, format, *args):  # keep request lines out of the logs
        pass


if __name__ == "__main__":
    try:
        from dotenv import load_dotenv

        load_dotenv(ROOT / ".env")
    except ImportError:
        pass
    port = int(os.environ.get("PORT", "8787"))
    print(f"advise: http://127.0.0.1:{port}/api/advise (model {MODEL})")
    HTTPServer(("127.0.0.1", port), handler).serve_forever()
