"""Tests for the AI endpoint caps (task C14). Run: ai/.venv/bin/python -m pytest ai/test_limits.py

The model is replaced by a counting fake, so no test calls Adaption.
"""

import base64
import copy
import json
import sys
import threading
import urllib.error
import urllib.request
from http.server import HTTPServer
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "ai"))
sys.path.insert(0, str(ROOT / "api"))

from advisor.limits import Limiter, TTLCache, ai_enabled, client_ip  # noqa: E402

FIXTURE = {k: v for k, v in json.loads((ROOT / "ai" / "fixtures" / "advise_example.json").read_text()).items() if not k.startswith("_")}
GOOD = {
    "summary": "The main gate gets crowded.",
    "changes": ["Widen the main gate from 4 m to 8 m."],
    "volunteerSpots": [{"p": {"x": 0, "y": -20}, "note": "Keep people moving."}],
    "announcements": ["Please walk slowly."],
}
PNG = "data:image/png;base64," + base64.b64encode((ROOT / "ai" / "fixtures" / "sketch_temple.png").read_bytes()).decode()


class Clock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t


# ---------------------------------------------------------------- units


def test_limiter_allows_up_to_the_per_ip_limit_in_an_hour():
    clock = Clock()
    lim = Limiter(per_ip=20, total=300, clock=clock)
    assert all(lim.allow("1.2.3.4") for _ in range(20))
    assert not lim.allow("1.2.3.4")
    assert lim.allow("5.6.7.8")  # another IP is not affected
    clock.t = 3600
    assert lim.allow("1.2.3.4")  # an hour later it is allowed again


def test_limiter_caps_the_instance_total():
    lim = Limiter(per_ip=5, total=12, clock=Clock())
    allowed = sum(lim.allow(f"10.0.0.{i}") for i in range(20) for _ in range(5))
    assert allowed == 12


def test_cache_expires_after_ten_minutes():
    clock = Clock()
    cache = TTLCache(ttl_s=600, clock=clock)
    cache.put("k", {"model": "m"})
    clock.t = 599
    assert cache.get("k") == {"model": "m"}
    clock.t = 600
    assert cache.get("k") is None


def test_client_ip_takes_the_first_forwarded_address():
    assert client_ip({"x-forwarded-for": "203.0.113.9, 10.0.0.1"}, "127.0.0.1") == "203.0.113.9"
    assert client_ip({}, "127.0.0.1") == "127.0.0.1"


def test_ai_enabled_reads_the_switch(monkeypatch):
    monkeypatch.delenv("AI_ENABLED", raising=False)
    assert ai_enabled()
    monkeypatch.setenv("AI_ENABLED", "0")
    assert not ai_enabled()


# ---------------------------------------------------------------- endpoints


def serve(module):
    httpd = HTTPServer(("127.0.0.1", 0), module.handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def post(url, body: dict, ip="198.51.100.7"):
    data = json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json", "X-Forwarded-For": ip}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


@pytest.fixture
def advise(monkeypatch):
    import advise as mod

    calls = []

    def fake(instructions, text, timeout, max_tokens=0):
        calls.append(1)
        return json.dumps(GOOD), "adaption:test"

    monkeypatch.setattr(mod, "ask_adaption", fake)
    monkeypatch.setattr(mod, "LIMITER", Limiter(mod.PER_IP_PER_HOUR, mod.PER_INSTANCE_PER_HOUR))
    monkeypatch.setattr(mod, "CACHE", TTLCache(ttl_s=600))
    monkeypatch.delenv("AI_ENABLED", raising=False)
    httpd = serve(mod)
    yield f"http://127.0.0.1:{httpd.server_port}/api/advise", calls
    httpd.shutdown()


def body(seed: int):
    b = copy.deepcopy(FIXTURE)
    b["scenario"]["seed"] = seed  # a different body each time, so the cache does not answer
    return b


def test_the_21st_advise_call_in_an_hour_gets_the_template(advise):
    url, calls = advise
    for i in range(20):
        status, plan = post(url, body(i))
        assert status == 200 and plan["model"] == "adaption:test"
    status, plan = post(url, body(99))
    assert status == 200
    assert plan["model"] == "template (limit reached)"
    assert plan["summary"] and plan["changes"]
    assert len(calls) == 20
    status, plan = post(url, body(100), ip="192.0.2.1")  # someone else is still served
    assert plan["model"] == "adaption:test"


def test_ai_enabled_0_makes_no_adaption_call(advise, monkeypatch):
    url, calls = advise
    monkeypatch.setenv("AI_ENABLED", "0")
    status, plan = post(url, body(1))
    assert status == 200 and plan["model"] == "template (AI paused)"
    assert calls == []


def test_a_repeated_body_is_served_from_the_cache(advise):
    url, calls = advise
    first = post(url, body(7))[1]
    second = post(url, body(7))[1]
    assert first == second
    assert len(calls) == 1


@pytest.fixture
def sketch(monkeypatch):
    import sketch as mod

    calls = []

    def fake(parts, timeout):
        calls.append(1)
        return json.dumps({"elements": [{"kind": "wall", "points": [[0, 0], [1000, 0]]}]}), "adaption:test"

    monkeypatch.setattr(mod, "ask_adaption", fake)
    monkeypatch.setattr(mod, "LIMITER", Limiter(mod.PER_IP_PER_HOUR, mod.PER_INSTANCE_PER_HOUR))
    monkeypatch.delenv("AI_ENABLED", raising=False)
    httpd = serve(mod)
    yield f"http://127.0.0.1:{httpd.server_port}/api/sketch", calls
    httpd.shutdown()


def test_the_6th_sketch_call_in_an_hour_is_a_429(sketch):
    url, calls = sketch
    for _ in range(5):
        assert post(url, {"image": PNG, "widthM": 120})[0] == 200
    status, reply = post(url, {"image": PNG, "widthM": 120})
    assert status == 429 and "draw the layout by hand" in reply["error"]
    assert len(calls) == 5


def test_sketch_is_paused_when_ai_is_off(sketch, monkeypatch):
    url, calls = sketch
    monkeypatch.setenv("AI_ENABLED", "0")
    status, reply = post(url, {"image": PNG, "widthM": 120})
    assert status == 503 and "paused" in reply["error"]
    assert calls == []
