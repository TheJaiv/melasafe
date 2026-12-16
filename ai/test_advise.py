"""Tests for /api/advise (task C03). Run: ai/.venv/bin/python -m pytest ai/test_advise.py

No test calls Adaption: the model is replaced by a fake `ask` function, and the
HTTP test runs without ADAPTION_API_KEY so it must fall back to the template.
"""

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

from advisor.fallback import build_plan  # noqa: E402
from advisor.plan import RequestError, check_request, make_plan, parse_plan  # noqa: E402
from advisor.plan_prompt import build_prompt  # noqa: E402

FIXTURE = json.loads((ROOT / "ai" / "fixtures" / "advise_example.json").read_text())

GOOD_HI = {
    "summary": "मुख्य द्वार पर भीड़ 6 लोग/m² तक पहुँचती है। द्वार चौड़ा करें।",
    "changes": ["मुख्य द्वार को 4 मीटर से 8 मीटर चौड़ा करें।", "आने और जाने के रास्ते अलग रखें।"],
    "volunteerSpots": [{"p": {"x": 0, "y": -20}, "note": "द्वार पर लोगों को चलते रहने दें।"}],
    "announcements": ["कृपया धीरे चलें और धक्का न दें।"],
}
GOOD_EN = {
    "summary": "The main gate reaches 6 people/m². Widen it.",
    "changes": ["Widen the main gate from 4 m to 8 m."],
    "volunteerSpots": [{"p": {"x": 0, "y": -20}, "note": "Keep people moving at the gate."}],
    "announcements": ["Please walk slowly and do not push."],
}


def example(language="en", with_fix=True):
    req = copy.deepcopy({k: v for k, v in FIXTURE.items() if not k.startswith("_")})
    req["language"] = language
    if not with_fix:
        req.pop("after", None)
        req.pop("fix", None)
    return req


def assert_plan_shape(plan):
    assert set(plan) == {"language", "summary", "changes", "volunteerSpots", "announcements", "model"}
    assert isinstance(plan["summary"], str) and plan["summary"]
    assert plan["changes"] and all(isinstance(c, str) and c for c in plan["changes"])
    assert plan["announcements"] and all(isinstance(a, str) and a for a in plan["announcements"])
    for spot in plan["volunteerSpots"]:
        assert isinstance(spot["p"]["x"], (int, float)) and isinstance(spot["p"]["y"], (int, float))
        assert isinstance(spot["note"], str) and spot["note"]


def devanagari(text):
    return sum(1 for ch in text if "ऀ" <= ch <= "ॿ")


# ---------------------------------------------------------------- fallback


def test_fallback_english_uses_the_metrics_and_the_fix():
    plan = build_plan(example("en"))
    assert_plan_shape(plan)
    assert plan["model"] == "fallback"
    assert plan["language"] == "en"
    assert "6 people/m²" in plan["summary"]
    assert "12 min" in plan["summary"]
    assert plan["changes"][0].startswith("Widen the main gate from 4 m to 8 m")
    assert "3.8" in plan["changes"][0]


def test_fallback_hindi_is_in_devanagari():
    plan = build_plan(example("hi"))
    assert_plan_shape(plan)
    assert plan["language"] == "hi"
    assert devanagari(plan["summary"]) > 20
    assert all(devanagari(a) > 5 for a in plan["announcements"])


def test_fallback_without_fix_suggests_no_tested_change():
    plan = build_plan(example("en", with_fix=False))
    assert_plan_shape(plan)
    assert not any("tested" in c for c in plan["changes"])


def test_fallback_other_languages_use_english_and_say_so():
    plan = build_plan(example("ta"))
    assert_plan_shape(plan)
    assert plan["language"] == "en"


def test_fallback_with_no_cars_does_not_talk_about_queues():
    req = example("en", with_fix=False)
    req["scenario"]["cars"] = 0
    req["before"]["maxJamLengthM"] = 0
    req["before"]["avgCarDelayMin"] = 0
    plan = build_plan(req)
    assert_plan_shape(plan)
    assert "queue" not in plan["summary"]


def test_fallback_with_a_calm_crowd_stays_calm():
    req = example("en", with_fix=False)
    req["before"].update(peakDensity=1.5, minutesAboveDanger=0)
    plan = build_plan(req)
    assert_plan_shape(plan)
    assert "comfortable" in plan["summary"]
    assert "crush" not in plan["summary"]


# ---------------------------------------------------------------- prompt


def test_prompt_has_the_layout_metrics_fix_and_language():
    instructions, text = build_prompt(example("hi"))
    assert "Hindi" in instructions and "JSON" in instructions
    for needle in ["gate-main", "Main gate", "dropoff-gate", "parking-1", "Temple Road", "6 people/m²", "crush risk", "Widen the main gate from 4 m to 8 m", "3.8 people/m²"]:
        assert needle in text, needle


# ---------------------------------------------------------------- JSON validation


def test_parse_plan_accepts_fenced_json():
    plan = parse_plan("```json\n" + json.dumps(GOOD_HI, ensure_ascii=False) + "\n```", example("hi"), "adaption:test")
    assert_plan_shape(plan)
    assert plan["model"] == "adaption:test"
    assert plan["language"] == "hi"


def test_parse_plan_accepts_flat_volunteer_spots():
    raw = dict(GOOD_EN, volunteerSpots=[{"x": 1, "y": -20, "note": "At the gate."}])
    plan = parse_plan(json.dumps(raw), example("en"), "m")
    assert plan["volunteerSpots"] == [{"p": {"x": 1, "y": -20}, "note": "At the gate."}]


def test_parse_plan_drops_spots_far_outside_the_walk_area():
    raw = dict(GOOD_EN, volunteerSpots=[{"p": {"x": 5000, "y": 0}, "note": "Far away."}, {"p": {"x": 0, "y": "a"}, "note": "Bad."}])
    plan = parse_plan(json.dumps(raw), example("en"), "m")
    assert plan["volunteerSpots"] == []


@pytest.mark.parametrize(
    "text",
    [
        "not json at all",
        json.dumps({"summary": "x"}),
        json.dumps(dict(GOOD_EN, changes="widen the gate")),
        json.dumps(dict(GOOD_EN, announcements=[])),
        json.dumps(dict(GOOD_EN, summary="  ")),
    ],
)
def test_parse_plan_rejects_bad_json(text):
    with pytest.raises(ValueError):
        parse_plan(text, example("en"), "m")


def test_parse_plan_rejects_the_wrong_language():
    with pytest.raises(ValueError):
        parse_plan(json.dumps(GOOD_EN), example("hi"), "m")


# ---------------------------------------------------------------- make_plan


class FakeModel:
    def __init__(self, *replies):
        self.replies = list(replies)
        self.calls = 0

    def __call__(self, instructions, text, timeout):
        self.calls += 1
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply, "adaption:test"


def test_make_plan_returns_the_model_plan():
    ask = FakeModel(json.dumps(GOOD_HI, ensure_ascii=False))
    plan, note = make_plan(example("hi"), ask)
    assert plan["model"] == "adaption:test"
    assert ask.calls == 1


def test_make_plan_retries_once_after_bad_json():
    ask = FakeModel("Sure! Here is your plan.", json.dumps(GOOD_EN))
    plan, _ = make_plan(example("en"), ask)
    assert plan["model"] == "adaption:test"
    assert ask.calls == 2


def test_make_plan_falls_back_after_two_bad_answers():
    ask = FakeModel("nope", "still nope")
    plan, note = make_plan(example("en"), ask)
    assert plan["model"] == "fallback"
    assert ask.calls == 2
    assert "ValueError" in note


def test_make_plan_falls_back_when_the_api_fails():
    ask = FakeModel(TimeoutError("slow"), TimeoutError("slow"))
    plan, note = make_plan(example("hi"), ask)
    assert plan["model"] == "fallback"
    assert plan["language"] == "hi"
    assert "TimeoutError" in note


def test_make_plan_does_not_retry_when_time_is_up():
    t = [0.0]

    def clock():
        return t[0]

    def slow_bad(instructions, text, timeout):
        t[0] += 19
        return "nope", "adaption:test"

    plan, _ = make_plan(example("en"), slow_bad, timeout_s=20, clock=clock)
    assert plan["model"] == "fallback"
    assert t[0] == 19


# ---------------------------------------------------------------- request checks and HTTP


def test_check_request_rejects_missing_metrics():
    req = example("en")
    del req["before"]
    with pytest.raises(RequestError):
        check_request(req)


def test_check_request_defaults_an_unknown_language_to_english():
    req = example("en")
    req["language"] = "xx"
    assert check_request(req)["language"] == "en"


@pytest.fixture
def server(monkeypatch):
    monkeypatch.delenv("ADAPTION_API_KEY", raising=False)
    import advise

    httpd = HTTPServer(("127.0.0.1", 0), advise.handler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{httpd.server_port}/api/advise"
    httpd.shutdown()


def post(url, body):
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


def test_http_post_without_a_key_returns_the_fallback_plan(server):
    status, plan = post(server, json.dumps(example("hi")).encode())
    assert status == 200
    assert_plan_shape(plan)
    assert plan["model"] == "fallback"
    assert plan["language"] == "hi"


def test_http_post_with_bad_json_is_a_400(server):
    status, body = post(server, b"{not json")
    assert status == 400
    assert "error" in body


# ---------------------------------------------------------------- C21: only the simulator's numbers and checked changes


def reply(**parts):
    return json.dumps(dict(GOOD_EN, **parts), ensure_ascii=False)


def test_a_reply_with_only_given_numbers_is_kept_whole():
    req = example("en")
    raw = reply(
        summary="The main gate reaches 6 people/m², crush risk for about 28 min. Widen it from 4 m to 8 m.",
        announcements=["Please walk slowly; there is time for all 2,500 visitors."],
    )
    plan, note = make_plan(req, FakeModel(raw))
    assert note == "try 1"
    data = json.loads(raw)
    assert plan["summary"] == data["summary"] and plan["changes"] == data["changes"] and plan["announcements"] == data["announcements"]


@pytest.mark.parametrize(
    "part, bad",
    [
        ("summary", "The main gate reaches 6 people/m². It is safe for 1,852 people."),
        ("changes", ["Widen the main gate from 4 m to 8 m.", "Add 12 volunteers at a new east gate of 6.5 m."]),
        ("announcements", ["Please walk slowly.", "The next batch goes in at 7:45."]),
        ("volunteerSpots", [{"p": {"x": 0, "y": -20}, "note": "Let 35 people in at a time."}]),
    ],
)
def test_a_part_with_an_invented_number_is_replaced_by_the_template(part, bad):
    req = example("en")
    plan, note = make_plan(req, FakeModel(reply(**{part: bad})))
    template = build_plan(req)
    assert plan[part] == template[part]
    assert note == f"try 1; template for {part}"
    for other in {"summary", "changes", "announcements"} - {part}:
        assert plan[other] == (GOOD_EN[other]), other  # the other parts stay the model's


def test_hindi_numbers_are_checked_too():
    req = example("hi")
    bad = dict(GOOD_HI, summary="मुख्य द्वार पर भीड़ ६ लोग/m² तक पहुँचती है। यहाँ १८५२ लोग सुरक्षित हैं।")
    plan = parse_plan(json.dumps(bad, ensure_ascii=False), req, "m")
    assert plan["summary"] == build_plan(req)["summary"]
    good = dict(GOOD_HI, summary="मुख्य द्वार पर भीड़ ६ लोग/m² तक पहुँचती है। द्वार ८ मीटर चौड़ा करें।")
    assert parse_plan(json.dumps(good, ensure_ascii=False), req, "m")["summary"] == good["summary"]


def test_prompt_lists_only_checked_changes_tested_one_first():
    _, text = build_prompt(example("en"))
    listed = text.split("CHANGES YOU MAY SUGGEST (only these)\n")[1].split("\n\n")[0].splitlines()
    assert listed[0].startswith("- Widen the main gate from 4 m to 8 m (tested in the simulator")
    assert all(line.startswith("- ") for line in listed)
    _, untested = build_prompt(example("en", with_fix=False))
    assert "No change was tested in the simulator for this run." in untested


def test_one_gate_gets_no_advice_to_split_entry_and_exit():
    req = example("en")
    gates = [e for e in req["layout"]["elements"] if e["kind"] == "gate"]
    req["layout"]["elements"] = [e for e in req["layout"]["elements"] if e["kind"] != "gate" or e is gates[0]]
    assert not any("separate gates" in c for c in build_plan(req)["changes"])
    assert "separate gates" not in build_prompt(req)[1]


def test_buildings_from_the_map_are_counted_not_listed():
    req = example("en")
    building = {"id": "mask-building-7", "kind": "stall", "label": "Building (from the map)", "points": [{"x": 1, "y": 1}, {"x": 9, "y": 1}, {"x": 9, "y": 9}]}
    req["layout"]["elements"] += [building, dict(building, id="mask-outline-1", kind="wall")]
    _, text = build_prompt(req)
    assert "mask-building-7" not in text and "Building (from the map)" not in text
    assert "Buildings and outlines from the map: 2." in text
