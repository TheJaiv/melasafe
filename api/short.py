"""POST and GET /api/short: short links for the visitor page and the plan (task C26).

A visitor or plan link carries the whole payload in its hash (800 to 1,800 characters), which
makes a QR code 100 squares wide. Here the browser sends that same text (the "code") and gets back
an 11-character id, so the link is `/go#s=<id>` and the QR code is 29 squares wide.

  POST {"code": "<the text after #v= or #p=>"}  -> {"id"}      (idempotent)
  GET  /api/short?i=<id>                         -> {"code"}    or 404 {"error": "not found"}

- id: the first 8 bytes of SHA-256 of the code, base64url (11 characters). The same plan always gets
  the same id, so a second POST changes nothing but the expiry, and nobody can overwrite a link.
  64 random-looking bits cannot be guessed: whoever has the link can open it, nobody else.
- code: only a MelaSafe payload is kept. It must be base64url, at most 120,000 characters, inflate
  (raw deflate, at most 2 MB) to JSON, and look like a visitor payload (kind "visitor") or a plan
  (layout and scenario). Anything else is a 400, so this is not free storage for other things.
- The store keeps the code for 400 days under `short:<id>`, nothing else: no IP, no time, no owner.
  A link made here holds what the long link held (the drawn places, the crowd, the helpline number
  the organiser typed for the poster), never a photo or a map picture.
- Limits: 60 new links per IP per hour. GET answers carry a long Cache-Control (the answer for an
  id never changes), so most opens never reach the store.
- Without the store's env vars: 503 {"error": "short links are off"}, and the app keeps the long
  link. It needs no ALERT_SECRET. Never print or log a code, an id or the store token.

Store: advisor/kvstore.py (Upstash Redis over its REST API).

Local run (with no store env the links live in memory until it stops):
  ai/.venv/bin/python api/short.py   ->  http://127.0.0.1:8790/api/short
"""

import base64
import hashlib
import json
import os
import re
import sys
import zlib
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT / "ai") not in sys.path:
    sys.path.insert(0, str(ROOT / "ai"))

from advisor import kvstore  # noqa: E402
from advisor.kvstore import StoreError  # noqa: E402
from advisor.limits import Limiter, client_ip  # noqa: E402

CODE_RE = re.compile(r"[A-Za-z0-9_-]+")
ID_RE = re.compile(r"[A-Za-z0-9_-]{11}")
MAX_CODE_CHARS = 120_000
MAX_JSON_BYTES = 2_000_000
MAX_BODY_BYTES = MAX_CODE_CHARS + 1024
KEEP_MS = 400 * 24 * 3600 * 1000
NEW_PER_IP_PER_HOUR = 60
NEW_PER_INSTANCE_PER_HOUR = 3000
GET_CACHE_HEADER = "public, max-age=86400, s-maxage=604800"
OFF = {"error": "short links are off"}

LOCAL_DEV = False  # set when run as a script: no store env then means an in-memory store
SERVICE = None  # built from the environment on first use


def make_id(code: str) -> str:
    return base64.urlsafe_b64encode(hashlib.sha256(code.encode("ascii")).digest()[:8]).rstrip(b"=").decode("ascii")


def payload_error(code):
    """Why this is not a MelaSafe link code, or None when it is one."""
    if not isinstance(code, str) or not code:
        return "code must be the text of a plan or visitor link"
    if len(code) > MAX_CODE_CHARS:
        return "code is too long"
    if not CODE_RE.fullmatch(code):
        return "code is not base64url"
    try:
        raw = base64.urlsafe_b64decode(code + "=" * (-len(code) % 4))
        inflater = zlib.decompressobj(-15)
        data = inflater.decompress(raw, MAX_JSON_BYTES)
        if inflater.unconsumed_tail or not inflater.eof:
            return "code is not a complete plan"
        body = json.loads(data)
    except (ValueError, zlib.error):
        return "code is not a plan or visitor link"
    if not isinstance(body, dict) or body.get("v") != 1:
        return "code is not a plan or visitor link"
    if body.get("kind") == "visitor":
        return None if isinstance(body.get("event"), str) else "code is not a plan or visitor link"
    if isinstance(body.get("layout"), dict) and isinstance(body.get("scenario"), dict):
        return None
    return "code is not a plan or visitor link"


class Shorts:
    """The two operations. Each returns (HTTP status, JSON body)."""

    def __init__(self, store, mono=None):
        self.store = store
        self.news = Limiter(NEW_PER_IP_PER_HOUR, NEW_PER_INSTANCE_PER_HOUR, **({"clock": mono} if mono else {}))

    def __repr__(self):
        return f"Shorts({self.store!r})"

    def put(self, body, ip: str):
        code = body.get("code") if isinstance(body, dict) else None
        error = payload_error(code)
        if error:
            return 400, {"error": error}
        if not self.news.allow(ip):
            return 429, {"error": "too many new links from here; try again in an hour"}
        link_id = make_id(code)
        self.store.set(f"short:{link_id}", code, KEEP_MS)  # again for a known id: the same value, a fresh expiry
        return 200, {"id": link_id}

    def get(self, link_id):
        if not isinstance(link_id, str) or not ID_RE.fullmatch(link_id):
            return 400, {"error": "not a short link"}
        stored = self.store.get(f"short:{link_id}")
        if not isinstance(stored, str) or payload_error(stored) is not None or make_id(stored) != link_id:
            return 404, {"error": "not found"}
        return 200, {"code": stored}


def service():
    """The Shorts for this instance, or None when short links are off (no store)."""
    global SERVICE
    if SERVICE is None:
        store = kvstore.store_from_env(LOCAL_DEV)
        if store is not None:
            SERVICE = Shorts(store)
    return SERVICE


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        shorts = service()
        if shorts is None:
            return self._send(503, OFF)
        ids = parse_qs(urlsplit(self.path).query).get("i", [])
        try:
            status, body = shorts.get(ids[0] if len(ids) == 1 else None)
        except StoreError as e:
            return self._store_down("read", e)
        self._send(status, body, GET_CACHE_HEADER if status == 200 else "no-store")

    def do_POST(self):
        shorts = service()
        if shorts is None:
            return self._send(503, OFF)
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY_BYTES:
            return self._send(400, {"error": 'send {"code": "..."} as JSON'})
        try:
            body = json.loads(self.rfile.read(length))
        except ValueError:
            return self._send(400, {"error": "body is not valid JSON"})
        try:
            status, out = shorts.put(body, client_ip(self.headers, self.client_address[0] if self.client_address else ""))
        except StoreError as e:
            return self._store_down("write", e)
        print(f"short: put {status}", flush=True)  # never the code or the id
        self._send(status, out)

    def _store_down(self, op, error: StoreError):
        print(f"short: {op} failed: {error}", flush=True)
        self._send(502, {"error": "short links are not reachable"})

    def _send(self, status: int, body: dict, cache: str = "no-store"):
        data = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", cache)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, format, *args):  # request lines carry ids; keep them out of the logs
        pass


if __name__ == "__main__":
    LOCAL_DEV = True
    port = int(os.environ.get("PORT", "8790"))
    print(f"short: http://127.0.0.1:{port}/api/short")
    HTTPServer(("127.0.0.1", port), handler).serve_forever()
