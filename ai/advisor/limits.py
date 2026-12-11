"""Caps for the public AI endpoints (task C14).

/api/advise and /api/sketch need no login, and every call can spend the team's Adaption
credits, so:
- AI_ENABLED=0 (Vercel env var) turns the model off: advise answers with the template plan,
  sketch says reading plans is paused. Default on.
- Per client IP and per instance, a sliding one-hour window of calls (Limiter).
- Identical advise bodies are answered from a 10-minute cache (TTLCache).
These live in memory, so a fresh Vercel instance starts from zero: the Vercel Firewall rule
in board/HUMANS.md (H09) is the outer cap. Nothing here logs bodies or keys.
"""

import hashlib
import os
import time
from collections import OrderedDict, deque

HOUR_S = 3600


def ai_enabled() -> bool:
    return os.environ.get("AI_ENABLED", "1").strip().lower() not in ("0", "false", "off", "no")


def client_ip(headers, peer: str = "") -> str:
    """The caller's IP: first entry of x-forwarded-for (set by Vercel), else x-real-ip, else the socket peer."""
    forwarded = (headers.get("x-forwarded-for") or "").split(",")[0].strip()
    return forwarded or (headers.get("x-real-ip") or "").strip() or peer or "unknown"


def body_key(raw: bytes) -> str:
    return hashlib.sha256(raw).hexdigest()


class Limiter:
    """At most `per_ip` calls per IP and `total` calls in all, in any window of `window_s` seconds."""

    def __init__(self, per_ip: int, total: int, window_s: float = HOUR_S, clock=time.monotonic):
        self.per_ip, self.total, self.window_s, self.clock = per_ip, total, window_s, clock
        self.calls = {}  # ip -> deque of call times
        self.all = deque()

    def _trim(self, q, now):
        while q and now - q[0] >= self.window_s:
            q.popleft()

    def allow(self, ip: str) -> bool:
        """Counts the call and returns True, or returns False (and counts nothing) when over a limit."""
        now = self.clock()
        self._trim(self.all, now)
        mine = self.calls.setdefault(ip, deque())
        self._trim(mine, now)
        if len(mine) >= self.per_ip or len(self.all) >= self.total:
            return False
        mine.append(now)
        self.all.append(now)
        if len(self.calls) > 10_000:  # forget idle IPs so memory stays small
            self.calls = {k: v for k, v in self.calls.items() if v}
        return True


class TTLCache:
    """Small in-memory cache: entries live `ttl_s` seconds, oldest dropped beyond `size`."""

    def __init__(self, ttl_s: float = 600, size: int = 200, clock=time.monotonic):
        self.ttl_s, self.size, self.clock = ttl_s, size, clock
        self.items = OrderedDict()

    def get(self, key):
        hit = self.items.get(key)
        if hit is None:
            return None
        at, value = hit
        if self.clock() - at >= self.ttl_s:
            del self.items[key]
            return None
        return value

    def put(self, key, value):
        self.items[key] = (self.clock(), value)
        self.items.move_to_end(key)
        while len(self.items) > self.size:
            self.items.popitem(last=False)
