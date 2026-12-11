"""POST /api/sketch: photo of a paper plan in, LayoutElements out (task C10, stretch).

Body: {"image": "data:image/jpeg;base64,...", "widthM": 120, "heightM": 90}
  widthM: real width of the drawn area in metres, confirmed by the user.
  heightM: optional; taken from the image's aspect ratio when missing.
Reply: {"elements": LayoutElement[], "roads": [{"points": Vec2[], "name": str}], "widthM": .., "heightM": .., "model": "adaption:gemma-4-31b-it"}
  roads: drivable road centre lines (internal roads and the road outside the main gate), for B15's addRoad.
  Positions are metres from the image centre, x east (right), y north (up).
  400 for a bad request, 502 when the model could not read the drawing.
Keep images under about 3 MB (Vercel's request limit is 4.5 MB): resize to 1600 px first.

Local run (reads .env):  ai/.venv/bin/python api/sketch.py   ->  http://127.0.0.1:8788/api/sketch
"""

import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT / "ai") not in sys.path:
    sys.path.insert(0, str(ROOT / "ai"))

from advisor.limits import Limiter, ai_enabled, client_ip  # noqa: E402
from advisor.sketch import SketchError, check_request, read_sketch  # noqa: E402

MODEL = os.environ.get("SKETCH_MODEL", "gemma-4-31b-it")
TIMEOUT_S = 45
MAX_BODY_BYTES = 6_000_000

# C14: the endpoint is public, so cap what it can spend (see ai/advisor/limits.py).
PER_IP_PER_HOUR = 5
PER_INSTANCE_PER_HOUR = 300
LIMITER = Limiter(PER_IP_PER_HOUR, PER_INSTANCE_PER_HOUR)


def ask_adaption(parts: list, timeout: float):
    from adaption import Adaption  # reads ADAPTION_API_KEY from the environment

    client = Adaption(timeout=timeout, max_retries=0)
    reply = client.responses.create(
        model=MODEL,
        input=[{"role": "user", "content": parts}],
        max_output_tokens=5000,
        temperature=0.1,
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
            return self._send(400, {"error": "send {image, widthM} as JSON, image under 4 MB"})
        try:
            req = check_request(json.loads(self.rfile.read(length)))
        except ValueError as e:
            return self._send(400, {"error": str(e)})

        if not ai_enabled():
            return self._send(503, {"error": "Reading plans is paused right now. Please draw the layout by hand."})
        if not LIMITER.allow(client_ip(self.headers, self.client_address[0] if self.client_address else "")):
            print("sketch: limit reached", flush=True)
            return self._send(429, {"error": "Too many plans read from your connection in the last hour. Try again later, or draw the layout by hand."})

        try:
            result, note = read_sketch(req, ask_adaption, TIMEOUT_S)
        except SketchError as e:
            print(f"sketch: failed ({e})", flush=True)
            return self._send(502, {"error": "could not read the drawing; try a clearer photo or draw the layout by hand"})
        print(f"sketch: {result['model']} {len(result['elements'])} elements ({note})", flush=True)
        self._send(200, result)

    def do_GET(self):
        self._send(405, {"error": "POST {image, widthM} to this URL"})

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
    port = int(os.environ.get("PORT", "8788"))
    print(f"sketch: http://127.0.0.1:{port}/api/sketch (model {MODEL})")
    HTTPServer(("127.0.0.1", port), handler).serve_forever()
