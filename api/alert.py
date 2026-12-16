"""GET and POST /api/alert: live crowd alerts for open visitor pages (task C25).

Design: docs/superpowers/specs/2026-12-16-crowd-alerts-design.md, section "Live channel".

  POST {"op": "create"}                                -> {"event", "key"}      (stores nothing)
  POST {"op": "send", "event", "key", "alert"}         -> {"alert", "sentAt"}   (the key holder only)
  GET  /api/alert?e=<event>                            -> {"alert", "sentAt"} or {"alert": null}

- event: 16 base64url characters, 8 random bytes and a 4-byte tag cut from
  HMAC-SHA256(ALERT_SECRET, "ev:" + the random bytes). Made-up ids fail the tag check and
  never reach the store.
- key: HMAC-SHA256(ALERT_SECRET, "key:" + event), base64url (43 characters), checked in
  constant time.
- alert: a card id, "full" or "clear" (^[a-z0-9-]{1,24}$). sentAt is the server's time in
  epoch milliseconds; any sentAt in the request is ignored.
- The store keeps only {alert, sentAt} under the event, for 48 hours. No plan, no text,
  no personal data.
- Limits: one send per event every 5 s (429 with Retry-After: 5), 30 creates per IP per hour.
- GET answers carry Cache-Control: public, s-maxage=3, and each instance answers the same
  event from memory for 3 s, so extra query strings reach the store at most every 3 s.

Store: Upstash Redis over its REST API (urllib, commands in the JSON body, never in the
URL). Without its env vars or ALERT_SECRET: 503 {"error": "live alerts are off"}.
Never print or log ALERT_SECRET, the store token or a key.

Local run (reads .env; with no store env the alerts live in memory until it stops):
  ai/.venv/bin/python api/alert.py   ->  http://127.0.0.1:8789/api/alert
"""

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import sys
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT / "ai") not in sys.path:
    sys.path.insert(0, str(ROOT / "ai"))

from advisor.limits import Limiter, TTLCache, client_ip  # noqa: E402

EVENT_RE = re.compile(r"[A-Za-z0-9_-]{16}")
ALERT_RE = re.compile(r"[a-z0-9-]{1,24}")
KEEP_MS = 48 * 3600 * 1000
SEND_GAP_MS = 5000
CREATES_PER_IP_PER_HOUR = 30
CREATES_PER_INSTANCE_PER_HOUR = 5000
READ_CACHE_S = 3
READ_CACHE_HEADER = "public, s-maxage=3"
MAX_BODY_BYTES = 2048
STORE_TIMEOUT_S = 4
MIN_SECRET_CHARS = 16
OFF = {"error": "live alerts are off"}
NOT_AN_EVENT = {"error": "not a live event"}

LOCAL_DEV = False  # set when run as a script: no store env then means an in-memory store
SERVICE = None  # built from the environment on first use


def b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


class StoreError(Exception):
    """The store did not answer, or said no. Carries no URL, token or value."""


class MemoryStore:
    """Stand-in for the store: local runs without store env, and the tests. Counts its calls."""

    def __init__(self, clock=time.time):
        self.clock = clock
        self.items = {}  # key -> (value, expires at, in seconds)
        self.calls = 0

    def _live(self, key):
        hit = self.items.get(key)
        if hit is not None and self.clock() >= hit[1]:
            del self.items[key]
            hit = None
        return None if hit is None else hit[0]

    def get(self, key):
        self.calls += 1
        return self._live(key)

    def set(self, key, value, ttl_ms, only_if_new=False) -> bool:
        self.calls += 1
        if only_if_new and self._live(key) is not None:
            return False
        self.items[key] = (value, self.clock() + ttl_ms / 1000)
        if len(self.items) > 50_000:  # a local run should never get here; keep memory bounded anyway
            self.items = {k: v for k, v in self.items.items() if self.clock() < v[1]}
        return True


class UpstashStore:
    """Upstash Redis over its REST API. Each command is a JSON array in the POST body, so no
    value ever goes into the URL path."""

    def __init__(self, url: str, token: str, opener=urllib.request.urlopen):
        self.url = url.rstrip("/")
        self._token = token
        self._opener = opener

    def __repr__(self):
        return "UpstashStore()"

    def _run(self, command):
        req = urllib.request.Request(
            self.url,
            data=json.dumps(command).encode("utf-8"),
            method="POST",
            headers={"Authorization": f"Bearer {self._token}", "Content-Type": "application/json"},
        )
        try:
            with self._opener(req, timeout=STORE_TIMEOUT_S) as res:
                answer = json.loads(res.read())
        except urllib.error.HTTPError as e:
            raise StoreError(f"store answered HTTP {e.code}") from None
        except (urllib.error.URLError, OSError, ValueError) as e:
            raise StoreError(f"store not reachable ({type(e).__name__})") from None
        if not isinstance(answer, dict) or "error" in answer:
            raise StoreError("store refused the command")
        return answer.get("result")

    def get(self, key):
        return self._run(["GET", key])

    def set(self, key, value, ttl_ms, only_if_new=False) -> bool:
        command = ["SET", key, value, "PX", str(int(ttl_ms))]
        if only_if_new:
            command.append("NX")
        return self._run(command) == "OK"


def stored_alert(raw) -> dict:
    """What the store holds for an event, as the GET answer. Anything odd reads as no alert."""
    try:
        value = json.loads(raw) if isinstance(raw, str) else None
    except ValueError:
        value = None
    if (
        isinstance(value, dict)
        and isinstance(value.get("alert"), str)
        and ALERT_RE.fullmatch(value["alert"])
        and isinstance(value.get("sentAt"), int)
        and not isinstance(value.get("sentAt"), bool)
    ):
        return {"alert": value["alert"], "sentAt": value["sentAt"]}
    return {"alert": None}


class Alerts:
    """The three operations. Each returns (HTTP status, JSON body)."""

    def __init__(self, secret: bytes, store, now_ms=None, mono=time.monotonic):
        self._secret = secret
        self.store = store
        self.now_ms = now_ms or (lambda: int(time.time() * 1000))
        self.creates = Limiter(CREATES_PER_IP_PER_HOUR, CREATES_PER_INSTANCE_PER_HOUR, clock=mono)
        self.reads = TTLCache(ttl_s=READ_CACHE_S, size=5000, clock=mono)

    def __repr__(self):
        return f"Alerts({self.store!r})"

    def _mac(self, message: bytes) -> bytes:
        return hmac.new(self._secret, message, hashlib.sha256).digest()

    def _tag(self, random_part: bytes) -> bytes:
        return self._mac(b"ev:" + random_part)[:4]

    def key_for(self, event: str) -> str:
        return b64url(self._mac(b"key:" + event.encode("ascii")))

    def known(self, event) -> bool:
        """Right shape and right tag: an event this server made. Checked before any store call."""
        if not isinstance(event, str) or not EVENT_RE.fullmatch(event):
            return False
        raw = base64.urlsafe_b64decode(event)  # 16 characters are exactly 12 bytes, no padding
        return hmac.compare_digest(raw[8:], self._tag(raw[:8]))

    def create(self, ip: str):
        if not self.creates.allow(ip):
            return 429, {"error": "too many new events from here; try again in an hour"}
        random_part = os.urandom(8)
        event = b64url(random_part + self._tag(random_part))
        return 200, {"event": event, "key": self.key_for(event)}

    def send(self, body: dict):
        event, key, card = body.get("event"), body.get("key"), body.get("alert")
        if not self.known(event):
            return 400, NOT_AN_EVENT
        if not isinstance(card, str) or not ALERT_RE.fullmatch(card):
            return 400, {"error": "alert must be a card id, full or clear"}
        given = key.encode("utf-8", "replace") if isinstance(key, str) else b""
        if not hmac.compare_digest(self.key_for(event).encode("ascii"), given):
            return 403, {"error": "wrong key for this event"}
        if not self.store.set(f"alert-gap:{event}", "1", SEND_GAP_MS, only_if_new=True):
            return 429, {"error": "one alert every 5 seconds; try again"}
        value = {"alert": card, "sentAt": self.now_ms()}
        self.store.set(f"alert:{event}", json.dumps(value), KEEP_MS)
        self.reads.put(event, value)  # this instance answers with the new alert at once
        return 200, value

    def read(self, event):
        if not self.known(event):
            return 400, NOT_AN_EVENT
        value = self.reads.get(event)
        if value is None:
            value = stored_alert(self.store.get(f"alert:{event}"))
            self.reads.put(event, value)
        return 200, value


def store_from_env():
    url = (os.environ.get("KV_REST_API_URL") or os.environ.get("UPSTASH_REDIS_REST_URL") or "").strip()
    token = (os.environ.get("KV_REST_API_TOKEN") or os.environ.get("UPSTASH_REDIS_REST_TOKEN") or "").strip()
    if url and token:
        return UpstashStore(url, token)
    return MemoryStore() if LOCAL_DEV else None


def service():
    """The Alerts for this instance, or None when live alerts are off (no store or no secret)."""
    global SERVICE
    if SERVICE is None:
        secret = os.environ.get("ALERT_SECRET", "").strip()
        store = store_from_env()
        if len(secret) >= MIN_SECRET_CHARS and store is not None:
            SERVICE = Alerts(secret.encode("utf-8"), store)
    return SERVICE


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        alerts = service()
        if alerts is None:
            return self._send(503, OFF)
        events = parse_qs(urlsplit(self.path).query).get("e", [])
        try:
            status, body = alerts.read(events[0] if len(events) == 1 else None)
        except StoreError as e:
            return self._store_down("read", e)
        self._send(status, body, READ_CACHE_HEADER if status == 200 else "no-store")

    def do_POST(self):
        alerts = service()
        if alerts is None:
            return self._send(503, OFF)
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY_BYTES:
            return self._send(400, {"error": 'send {"op": "create"} or {"op": "send", ...} as JSON'})
        try:
            body = json.loads(self.rfile.read(length))
        except ValueError:
            return self._send(400, {"error": "body is not valid JSON"})
        op = body.get("op") if isinstance(body, dict) else None
        try:
            if op == "create":
                status, out = alerts.create(client_ip(self.headers, self.client_address[0] if self.client_address else ""))
            elif op == "send":
                status, out = alerts.send(body)
            else:
                return self._send(400, {"error": 'op must be "create" or "send"'})
        except StoreError as e:
            return self._store_down(op, e)
        print(f"alert: {op} {status}", flush=True)  # never the event, the key or the secret
        self._send(status, out, retry_after=5 if status == 429 and op == "send" else None)

    def _store_down(self, op, error: StoreError):
        print(f"alert: {op} failed: {error}", flush=True)
        self._send(502, {"error": "live alerts are not reachable"})

    def _send(self, status: int, body: dict, cache: str = "no-store", retry_after=None):
        data = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", cache)
        if retry_after:
            self.send_header("Retry-After", str(retry_after))
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, format, *args):  # request lines carry event ids; keep them out of the logs
        pass


if __name__ == "__main__":
    try:
        from dotenv import load_dotenv

        load_dotenv(ROOT / ".env")
    except ImportError:
        pass
    LOCAL_DEV = True
    if len(os.environ.get("ALERT_SECRET", "").strip()) < MIN_SECRET_CHARS:
        os.environ["ALERT_SECRET"] = secrets.token_urlsafe(32)  # this run only; never printed
    alerts = service()
    kind = "memory, until this stops" if isinstance(alerts.store, MemoryStore) else "Upstash"
    port = int(os.environ.get("PORT", "8789"))
    print(f"alert: http://127.0.0.1:{port}/api/alert (store: {kind})")
    HTTPServer(("127.0.0.1", port), handler).serve_forever()
