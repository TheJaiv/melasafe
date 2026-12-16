"""Tests for /api/alert (task C25). Run: ai/.venv/bin/python -m pytest ai/test_alert.py

No test touches the network: the store is MemoryStore (which counts its calls) or
UpstashStore with a fake opener. The secret below is a test value, not a real one.
"""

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

import alert  # noqa: E402

SECRET = b"test-secret-for-alert-tests-only-0123"
STORE_ENV = ("KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN")


class Clock:
    """One fake clock for the store's expiry, the caches and the server time."""

    def __init__(self):
        self.t = 1_766_000_000.0

    def __call__(self):
        return self.t

    def ms(self):
        return int(round(self.t * 1000))


@pytest.fixture
def clock():
    return Clock()


@pytest.fixture
def store(clock):
    return alert.MemoryStore(clock=clock)


@pytest.fixture
def alerts(store, clock):
    return alert.Alerts(SECRET, store, now_ms=clock.ms, mono=clock)


def new_event(alerts, ip="203.0.113.7"):
    status, body = alerts.create(ip)
    assert status == 200
    return body["event"], body["key"]


def send(alerts, event, key, card="gate-steps", **extra):
    return alerts.send({"op": "send", "event": event, "key": key, "alert": card, **extra})


# ---------------------------------------------------------------- create


def test_create_gives_a_checked_event_and_a_key_and_stores_nothing(alerts, store):
    event, key = new_event(alerts)
    assert alert.EVENT_RE.fullmatch(event)
    assert len(key) == 43 and all(c.isalnum() or c in "-_" for c in key)
    assert alerts.known(event)
    assert store.calls == 0
    other, other_key = new_event(alerts)
    assert other != event and other_key != key


def test_an_event_from_another_secret_is_not_known(alerts, store, clock):
    stranger = alert.Alerts(b"some-other-secret-0123456789", store, now_ms=clock.ms, mono=clock)
    event, key = new_event(stranger)
    assert not alerts.known(event)
    assert alerts.read(event)[0] == 400
    assert send(alerts, event, key)[0] == 400
    assert store.calls == 0


# ---------------------------------------------------------------- send and read


def test_the_right_key_sends_and_a_read_shows_it(alerts, clock):
    event, key = new_event(alerts)
    assert alerts.read(event) == (200, {"alert": None})
    clock.t += 10
    status, body = send(alerts, event, key)
    assert status == 200
    assert body == {"alert": "gate-steps", "sentAt": clock.ms()}
    assert alerts.read(event) == (200, {"alert": "gate-steps", "sentAt": clock.ms()})


def test_send_keeps_the_server_time_not_the_callers(alerts, clock):
    event, key = new_event(alerts)
    status, body = send(alerts, event, key, sentAt=0)
    assert status == 200 and body["sentAt"] == clock.ms()


@pytest.mark.parametrize("wrong", ["", "x", None, 42, ["k"], "KEY"])
def test_a_wrong_key_is_403_and_changes_nothing(alerts, wrong):
    event, key = new_event(alerts)
    assert send(alerts, event, wrong)[0] == 403
    assert send(alerts, event, key[:-1])[0] == 403
    assert send(alerts, event, key + "A")[0] == 403
    assert alerts.read(event) == (200, {"alert": None})


def test_one_events_key_does_not_open_another(alerts):
    event, _ = new_event(alerts)
    _, other_key = new_event(alerts)
    assert send(alerts, event, other_key)[0] == 403


def test_clear_and_full_are_stored_like_any_card(alerts, clock):
    event, key = new_event(alerts)
    assert send(alerts, event, key, "gate-steps")[0] == 200
    clock.t += 5
    assert send(alerts, event, key, "clear")[0] == 200
    assert alerts.read(event)[1]["alert"] == "clear"
    clock.t += 5
    assert send(alerts, event, key, "full")[0] == 200
    assert alerts.read(event)[1]["alert"] == "full"


MADE_UP = [
    "AAAAAAAAAAAAAAAA",  # right shape, wrong tag
    "abcdefghijklmnop",
    "short",
    "AAAAAAAAAAAAAAAAA",  # 17 characters
    "AAAAAAAA/AAAAAAA",
    "../../flushall/x",
    "AAAAAAAA AAAAAAA",
    "AAAAAAAAAAAAAAA=",
    "",
    None,
    1234567890123456,
    ["AAAAAAAAAAAAAAAA"],
]


@pytest.mark.parametrize("event", MADE_UP)
def test_made_up_and_malformed_events_never_reach_the_store(alerts, store, event):
    _, key = new_event(alerts)
    assert alerts.read(event) == (400, {"error": "not a live event"})
    assert send(alerts, event, key)[0] == 400
    assert store.calls == 0


def test_a_real_event_with_one_character_changed_is_turned_away(alerts, store):
    event, key = new_event(alerts)
    flipped = event[:-1] + ("A" if event[-1] != "A" else "B")
    assert alerts.read(flipped)[0] == 400
    assert send(alerts, flipped, key)[0] == 400
    assert store.calls == 0


@pytest.mark.parametrize("card", ["Gate-Steps", "gate steps", "gate_steps", "x" * 25, "", None, 5, "गेट", "gate-steps\n"])
def test_bad_alert_ids_are_400(alerts, store, card):
    event, key = new_event(alerts)
    assert send(alerts, event, key, card)[0] == 400
    assert store.calls == 0


def test_the_longest_alert_id_is_24_characters(alerts):
    event, key = new_event(alerts)
    assert send(alerts, event, key, "a" * 24)[0] == 200


# ---------------------------------------------------------------- rate limits


def test_one_send_per_event_every_5_seconds(alerts, clock):
    event, key = new_event(alerts)
    other, other_key = new_event(alerts)
    assert send(alerts, event, key)[0] == 200
    clock.t += 4.9
    assert send(alerts, event, key, "clear")[0] == 429
    assert send(alerts, other, other_key)[0] == 200  # other events are not held up
    assert alerts.read(event)[1]["alert"] == "gate-steps"
    clock.t += 0.1
    assert send(alerts, event, key, "clear")[0] == 200


def test_30_creates_per_ip_per_hour(alerts, clock):
    for _ in range(30):
        assert alerts.create("198.51.100.1")[0] == 200
    status, body = alerts.create("198.51.100.1")
    assert status == 429 and "error" in body
    assert alerts.create("198.51.100.2")[0] == 200
    clock.t += 3600
    assert alerts.create("198.51.100.1")[0] == 200


# ---------------------------------------------------------------- expiry and the read cache


def test_an_alert_lasts_48_hours(alerts, clock):
    event, key = new_event(alerts)
    assert send(alerts, event, key)[0] == 200
    clock.t += 48 * 3600 - 3
    assert alerts.read(event)[1]["alert"] == "gate-steps"  # and kept in this instance's memory for 3 s
    clock.t += 3
    assert alerts.read(event) == (200, {"alert": None})


def test_reads_reach_the_store_at_most_once_every_3_seconds(alerts, store, clock):
    event, _ = new_event(alerts)
    alerts.read(event)
    alerts.read(event)
    assert store.calls == 1
    clock.t += 2.9
    alerts.read(event)
    assert store.calls == 1
    clock.t += 0.1
    alerts.read(event)
    assert store.calls == 2


def test_a_send_shows_at_once_on_the_same_instance(alerts):
    event, key = new_event(alerts)
    assert alerts.read(event)[1] == {"alert": None}  # now cached for 3 s
    send(alerts, event, key)
    assert alerts.read(event)[1]["alert"] == "gate-steps"


@pytest.mark.parametrize(
    "stored",
    ["not json", "[]", json.dumps({"alert": "BAD ID", "sentAt": 1}), json.dumps({"alert": "gate-steps"}), json.dumps({"alert": "x", "sentAt": "noon"})],
)
def test_odd_stored_values_read_as_no_alert(alerts, store, stored):
    event, _ = new_event(alerts)
    store.set(f"alert:{event}", stored, 60_000)
    assert alerts.read(event) == (200, {"alert": None})


# ---------------------------------------------------------------- Upstash over REST


class FakeResponse:
    def __init__(self, body):
        self.body = json.dumps(body).encode()

    def read(self):
        return self.body

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


class FakeUpstash:
    """Records each request and answers like Upstash's REST API."""

    def __init__(self, answers=None, fail=None):
        self.requests, self.answers, self.fail = [], list(answers or []), fail

    def __call__(self, req, timeout):
        self.requests.append(req)
        if self.fail:
            raise self.fail
        return FakeResponse(self.answers.pop(0) if self.answers else {"result": "OK"})


URL = "https://example-store.upstash.io"
TOKEN = "test-token-not-real"


def test_upstash_commands_go_in_the_body_never_the_url():
    fake = FakeUpstash([{"result": "OK"}, {"result": None}, {"result": "v"}])
    store = alert.UpstashStore(URL + "/", TOKEN, opener=fake)
    assert store.set("alert:x", "v", 172_800_000) is True
    assert store.set("alert-gap:x", "1", 5000, only_if_new=True) is False
    assert store.get("alert:x") == "v"
    bodies = [json.loads(r.data) for r in fake.requests]
    assert bodies == [["SET", "alert:x", "v", "PX", "172800000"], ["SET", "alert-gap:x", "1", "PX", "5000", "NX"], ["GET", "alert:x"]]
    for r in fake.requests:
        assert r.full_url == URL
        assert r.get_method() == "POST"
        assert r.get_header("Authorization") == f"Bearer {TOKEN}"


def test_a_send_through_upstash_keeps_the_alert_48_hours(clock):
    fake = FakeUpstash()
    alerts = alert.Alerts(SECRET, alert.UpstashStore(URL, TOKEN, opener=fake), now_ms=clock.ms, mono=clock)
    event, key = new_event(alerts)
    assert send(alerts, event, key)[0] == 200
    gap, keep = [json.loads(r.data) for r in fake.requests]
    assert gap == ["SET", f"alert-gap:{event}", "1", "PX", "5000", "NX"]
    assert keep[:2] == ["SET", f"alert:{event}"] and keep[3:] == ["PX", str(48 * 3600 * 1000)]
    assert json.loads(keep[2]) == {"alert": "gate-steps", "sentAt": clock.ms()}


@pytest.mark.parametrize("fail", [urllib.error.URLError("down"), TimeoutError("slow"), None])
def test_a_store_failure_is_a_store_error_without_the_token(fail):
    fake = FakeUpstash([{"error": "WRONGPASS invalid token"}], fail=fail)
    store = alert.UpstashStore(URL, TOKEN, opener=fake)
    with pytest.raises(alert.StoreError) as caught:
        store.get("alert:x")
    assert TOKEN not in str(caught.value) and TOKEN not in repr(store)


# ---------------------------------------------------------------- settings from the environment


@pytest.fixture
def no_env(monkeypatch):
    for name in STORE_ENV + ("ALERT_SECRET",):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(alert, "SERVICE", None)
    monkeypatch.setattr(alert, "LOCAL_DEV", False)
    return monkeypatch


def test_off_without_the_store_or_the_secret(no_env):
    assert alert.service() is None
    no_env.setenv("ALERT_SECRET", SECRET.decode())
    assert alert.service() is None  # no store
    no_env.delenv("ALERT_SECRET")
    no_env.setenv("KV_REST_API_URL", URL)
    no_env.setenv("KV_REST_API_TOKEN", TOKEN)
    assert alert.service() is None  # no secret
    no_env.setenv("ALERT_SECRET", "too-short")
    assert alert.service() is None


@pytest.mark.parametrize("names", [("KV_REST_API_URL", "KV_REST_API_TOKEN"), ("UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN")])
def test_the_store_env_names_of_either_integration_work(no_env, names):
    no_env.setenv("ALERT_SECRET", SECRET.decode())
    no_env.setenv(names[0], URL)
    no_env.setenv(names[1], TOKEN)
    service = alert.service()
    assert isinstance(service.store, alert.UpstashStore)
    assert service.store.url == URL


def test_local_dev_without_a_store_keeps_alerts_in_memory(no_env):
    no_env.setattr(alert, "LOCAL_DEV", True)
    no_env.setenv("ALERT_SECRET", SECRET.decode())
    assert isinstance(alert.service().store, alert.MemoryStore)


# ---------------------------------------------------------------- over HTTP


@pytest.fixture
def server():
    srv = HTTPServer(("127.0.0.1", 0), alert.handler)
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{srv.server_port}/api/alert"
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


def test_503_when_live_alerts_are_off(no_env, server):
    for status, headers, body in (call(server + "?e=AAAAAAAAAAAAAAAA"), call(server, {"op": "create"})):
        assert status == 503
        assert body == {"error": "live alerts are off"}
        assert headers["Cache-Control"] == "no-store"


def test_over_http_create_send_read_and_the_cache_header(monkeypatch, server, clock, capsys):
    alerts = alert.Alerts(SECRET, alert.MemoryStore(clock=clock), now_ms=clock.ms, mono=clock)
    monkeypatch.setattr(alert, "SERVICE", alerts)

    status, headers, made = call(server, {"op": "create"})
    assert status == 200 and set(made) == {"event", "key"}
    assert headers["Cache-Control"] == "no-store"
    event, key = made["event"], made["key"]

    status, headers, body = call(f"{server}?e={event}")
    assert (status, body) == (200, {"alert": None})
    assert headers["Cache-Control"] == "public, s-maxage=3"

    assert call(server, {"op": "send", "event": event, "key": "wrong", "alert": "gate-steps"})[0] == 403
    status, headers, body = call(server, {"op": "send", "event": event, "key": key, "alert": "gate-steps"})
    assert status == 200 and body["alert"] == "gate-steps"
    assert headers["Cache-Control"] == "no-store"

    status, headers, body = call(f"{server}?e={event}&t=123")  # a cache-busting extra is fine
    assert (status, body["alert"]) == (200, "gate-steps")
    assert headers["Cache-Control"] == "public, s-maxage=3"
    assert "stale-while-revalidate" not in headers["Cache-Control"]

    status, headers, _ = call(server, {"op": "send", "event": event, "key": key, "alert": "clear"})
    assert status == 429 and headers["Retry-After"] == "5"

    status, headers, _ = call(f"{server}?e=AAAAAAAAAAAAAAAA")
    assert status == 400 and headers["Cache-Control"] == "no-store"
    assert call(server)[0] == 400  # no event at all
    assert call(f"{server}?e={event}&e={event}")[0] == 400
    assert call(server, raw=b"not json")[0] == 400
    assert call(server, raw=b"[]")[0] == 400
    assert call(server, {"op": "delete", "event": event})[0] == 400
    assert call(server, raw=b"x" * 5000)[0] == 400

    printed = capsys.readouterr()
    for secret in (key, SECRET.decode()):
        assert secret not in printed.out and secret not in printed.err


def test_a_store_failure_is_502_over_http(monkeypatch, server, clock):
    store = alert.UpstashStore(URL, TOKEN, opener=FakeUpstash(fail=urllib.error.URLError("down")))
    alerts = alert.Alerts(SECRET, store, now_ms=clock.ms, mono=clock)
    monkeypatch.setattr(alert, "SERVICE", alerts)
    event, key = new_event(alerts)
    for status, headers, body in (call(f"{server}?e={event}"), call(server, {"op": "send", "event": event, "key": key, "alert": "clear"})):
        assert status == 502 and headers["Cache-Control"] == "no-store"
        assert TOKEN not in json.dumps(body)
