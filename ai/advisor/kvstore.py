"""The small key-value store behind /api/alert and /api/short: Upstash Redis over its REST API.

Moved here from api/alert.py (task C26) so both functions use one client. Without the store's
env vars the functions are off; run as a script (local dev) they use MemoryStore instead.
Nothing here logs or prints a URL, token, key or value.
"""

import json
import os
import time
import urllib.error
import urllib.request

STORE_TIMEOUT_S = 4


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


def store_from_env(local_dev: bool = False):
    """The Upstash store from the environment, MemoryStore for a local run, or None (functions are off)."""
    url = (os.environ.get("KV_REST_API_URL") or os.environ.get("UPSTASH_REDIS_REST_URL") or "").strip()
    token = (os.environ.get("KV_REST_API_TOKEN") or os.environ.get("UPSTASH_REDIS_REST_TOKEN") or "").strip()
    if url and token:
        return UpstashStore(url, token)
    return MemoryStore() if local_dev else None
