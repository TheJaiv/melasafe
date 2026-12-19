"""Tests for /api/short (task C26). Run: ai/.venv/bin/python -m pytest ai/test_short.py

No test touches the network: the store is MemoryStore or UpstashStore with a fake opener.
"""

import base64
import json
import sys
import threading
import urllib.error
import urllib.request
import zlib
from http.server import HTTPServer
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "ai"))
sys.path.insert(0, str(ROOT / "api"))

import short  # noqa: E402
from advisor.kvstore import MemoryStore, StoreError, UpstashStore  # noqa: E402

STORE_ENV = ("KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN")
URL = "https://example-store.upstash.io"
TOKEN = "test-token-not-real"


def pack(obj, level=9) -> str:
    """What the browser's packJson makes: raw deflate, then base64url without padding."""
    packer = zlib.compressobj(level, zlib.DEFLATED, -15)
    raw = packer.compress(json.dumps(obj).encode()) + packer.flush()
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


VISITOR = {"v": 1, "kind": "visitor", "event": "Pushkar Mela", "place": "Brahma Temple", "posts": []}
PLAN = {"v": 1, "layout": {"name": "Shanti Vihar", "elements": []}, "scenario": {"walkers": 920}, "roads": "tiles"}


class Clock:
    def __init__(self):
        self.t = 1000.0

    def __call__(self):
        return self.t


@pytest.fixture
def clock():
    return Clock()


@pytest.fixture
def store(clock):
    return MemoryStore(clock=clock)


@pytest.fixture
def shorts(store, clock):
    return short.Shorts(store, mono=clock)


# ---------------------------------------------------------------- what is kept


@pytest.mark.parametrize("payload", [VISITOR, PLAN])
def test_a_link_code_gets_an_11_character_id_and_comes_back_whole(shorts, payload):
    code = pack(payload)
    status, body = shorts.put({"code": code}, "203.0.113.7")
    assert status == 200 and short.ID_RE.fullmatch(body["id"])
    assert shorts.get(body["id"]) == (200, {"code": code})


def test_the_same_code_always_has_the_same_id_and_a_second_post_adds_nothing(shorts, store):
    code = pack(VISITOR)
    first = shorts.put({"code": code}, "203.0.113.7")[1]["id"]
    again = shorts.put({"code": code}, "203.0.113.8")[1]["id"]
    assert first == again
    assert len(store.items) == 1
    other = shorts.put({"code": pack({**VISITOR, "event": "Another"})}, "203.0.113.7")[1]["id"]
    assert other != first


def test_a_link_lasts_400_days_and_posting_it_again_starts_the_time_over(shorts, store, clock):
    code = pack(VISITOR)
    link_id = shorts.put({"code": code}, "203.0.113.7")[1]["id"]
    clock.t += 399 * 24 * 3600
    assert shorts.get(link_id)[0] == 200
    shorts.put({"code": code}, "203.0.113.7")
    clock.t += 399 * 24 * 3600
    assert shorts.get(link_id)[0] == 200
    clock.t += 2 * 24 * 3600
    assert shorts.get(link_id) == (404, {"error": "not found"})


# ---------------------------------------------------------------- what is turned away


def bomb():
    packer = zlib.compressobj(9, zlib.DEFLATED, -15)
    raw = packer.compress(b'{"v":1,"kind":"visitor","event":"x","pad":"' + b"0" * 3_000_000 + b'"}') + packer.flush()
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def deflated(text: bytes) -> str:
    packer = zlib.compressobj(9, zlib.DEFLATED, -15)
    return base64.urlsafe_b64encode(packer.compress(text) + packer.flush()).rstrip(b"=").decode()


@pytest.mark.parametrize(
    "code",
    [
        None,
        "",
        42,
        "not base64 !",
        "x" * (short.MAX_CODE_CHARS + 1),
        "AAAA",  # base64 of nothing deflated
        deflated(b"just some text"),
        deflated(b'{"v": 1}'),
        deflated(b'{"v": 2, "kind": "visitor", "event": "x"}'),
        deflated(b'{"v": 1, "kind": "visitor", "event": 5}'),
        deflated(b'{"v": 1, "layout": [], "scenario": {}}'),
        deflated(b"[1, 2, 3]"),
        pack(VISITOR)[:-30],  # cut short
        bomb(),
    ],
    ids=lambda c: str(c)[:24],
)
def test_anything_that_is_not_a_melasafe_link_is_400_and_stores_nothing(shorts, store, code):
    status, body = shorts.put({"code": code}, "203.0.113.7")
    assert status == 400 and "error" in body
    assert store.items == {}


def test_a_body_that_is_not_an_object_is_400(shorts):
    assert shorts.put(["code"], "203.0.113.7")[0] == 400
    assert shorts.put({}, "203.0.113.7")[0] == 400


@pytest.mark.parametrize("bad", [None, "", "short", "x" * 12, "has space!!", "../../etc/p"])
def test_a_made_up_id_is_400(shorts, store, bad):
    assert shorts.get(bad)[0] == 400
    assert store.calls == 0


def test_an_unknown_id_is_404_and_a_tampered_store_value_is_not_served(shorts, store):
    assert shorts.get("AAAAAAAAAAA") == (404, {"error": "not found"})
    code = pack(VISITOR)
    link_id = shorts.put({"code": code}, "203.0.113.7")[1]["id"]
    store.set(f"short:{link_id}", pack({**VISITOR, "event": "Changed"}), 1000)  # under another id
    assert shorts.get(link_id)[0] == 404
    store.set(f"short:{link_id}", "not a code", 1000)
    assert shorts.get(link_id)[0] == 404


def test_60_new_links_per_ip_per_hour(shorts, clock):
    for i in range(60):
        assert shorts.put({"code": pack({**VISITOR, "event": f"e{i}"})}, "203.0.113.7")[0] == 200
    assert shorts.put({"code": pack({**VISITOR, "event": "one more"})}, "203.0.113.7")[0] == 429
    assert shorts.put({"code": pack({**VISITOR, "event": "one more"})}, "203.0.113.9")[0] == 200
    clock.t += 3601
    assert shorts.put({"code": pack({**VISITOR, "event": "one more"})}, "203.0.113.7")[0] == 200


def test_a_rejected_code_does_not_count_against_the_limit(shorts):
    for _ in range(100):
        shorts.put({"code": "nope"}, "203.0.113.7")
    assert shorts.put({"code": pack(VISITOR)}, "203.0.113.7")[0] == 200


# ---------------------------------------------------------------- the store, and settings from the environment


class FakeResponse:
    def __init__(self, body):
        self.body = json.dumps(body).encode()

    def read(self):
        return self.body

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def test_a_post_through_upstash_keeps_the_code_400_days_and_never_puts_it_in_the_url():
    seen = []

    def opener(req, timeout):
        seen.append(req)
        return FakeResponse({"result": "OK"})

    shorts = short.Shorts(UpstashStore(URL, TOKEN, opener=opener))
    code = pack(VISITOR)
    link_id = shorts.put({"code": code}, "203.0.113.7")[1]["id"]
    (req,) = seen
    assert req.full_url == URL
    command = json.loads(req.data)
    assert command == ["SET", f"short:{link_id}", code, "PX", str(400 * 24 * 3600 * 1000)]


@pytest.fixture
def no_env(monkeypatch):
    for name in STORE_ENV + ("ALERT_SECRET",):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(short, "SERVICE", None)
    monkeypatch.setattr(short, "LOCAL_DEV", False)
    return monkeypatch


def test_off_without_the_store_and_on_with_it_without_any_secret(no_env):
    assert short.service() is None
    no_env.setenv("KV_REST_API_URL", URL)
    no_env.setenv("KV_REST_API_TOKEN", TOKEN)
    assert isinstance(short.service().store, UpstashStore)  # ALERT_SECRET is not needed


def test_local_dev_without_a_store_keeps_links_in_memory(no_env):
    no_env.setattr(short, "LOCAL_DEV", True)
    assert isinstance(short.service().store, MemoryStore)


# ---------------------------------------------------------------- over HTTP


@pytest.fixture
def server():
    srv = HTTPServer(("127.0.0.1", 0), short.handler)
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{srv.server_port}/api/short"
    srv.shutdown()
    srv.server_close()


def call(url, body=None, raw=None):
    data = raw if raw is not None else (None if body is None else json.dumps(body).encode())
    req = urllib.request.Request(url, data=data, method="GET" if data is None else "POST", headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=5) as res:
            return res.status, res.headers, json.loads(res.read())
    except urllib.error.HTTPError as e:
        return e.code, e.headers, json.loads(e.read())


def test_503_when_short_links_are_off(no_env, server):
    status, headers, body = call(server, {"code": pack(VISITOR)})
    assert status == 503 and body == short.OFF and headers["Cache-Control"] == "no-store"
    assert call(server + "?i=AAAAAAAAAAA")[0] == 503


def test_over_http_post_then_get_with_a_long_cache_and_no_code_in_the_logs(monkeypatch, server, capsys):
    monkeypatch.setattr(short, "SERVICE", short.Shorts(MemoryStore()))
    code = pack(PLAN)
    status, headers, body = call(server, {"code": code})
    assert status == 200 and headers["Cache-Control"] == "no-store"
    status, headers, got = call(f"{server}?i={body['id']}")
    assert status == 200 and got == {"code": code}
    assert "max-age=86400" in headers["Cache-Control"] and "s-maxage" in headers["Cache-Control"]
    status, headers, got = call(f"{server}?i=AAAAAAAAAAA")
    assert status == 404 and headers["Cache-Control"] == "no-store"
    assert call(f"{server}?i=a&i=b")[0] == 400
    assert call(server)[0] == 400  # a GET with no id
    logged = capsys.readouterr().out
    assert "short: put 200" in logged and code not in logged and body["id"] not in logged


def test_over_http_bad_bodies_are_400(monkeypatch, server):
    monkeypatch.setattr(short, "SERVICE", short.Shorts(MemoryStore()))
    assert call(server, raw=b"not json")[0] == 400
    assert call(server, raw=b"[]")[0] == 400
    assert call(server, raw=b"x" * (short.MAX_BODY_BYTES + 1))[0] == 400
    assert call(server, {"code": "nope"})[0] == 400


def test_a_store_failure_is_502_over_http_and_the_token_is_not_in_the_answer(monkeypatch, server, capsys):
    def down(req, timeout):
        raise urllib.error.URLError("down")

    monkeypatch.setattr(short, "SERVICE", short.Shorts(UpstashStore(URL, TOKEN, opener=down)))
    status, _, body = call(server, {"code": pack(VISITOR)})
    assert status == 502 and TOKEN not in json.dumps(body)
    assert call(f"{server}?i=AAAAAAAAAAA")[0] == 502
    assert TOKEN not in capsys.readouterr().out
    assert issubclass(StoreError, Exception)
