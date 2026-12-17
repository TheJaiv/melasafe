"""Tests for the event plan texts (task C11). Run: ai/.venv/bin/python -m pytest ai/test_event_texts.py

Fixture: the made-up Shanti Vihar society with the app's mock event plan (ai/fixtures/advise_society.json).
No test calls Adaption.
"""

import copy
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "ai"))

from advisor.event_texts import allowed_numbers, check_texts, clock, invented, numbers_in, template_texts  # noqa: E402
from advisor.fallback import build_plan  # noqa: E402
from advisor.plan import check_request, make_plan  # noqa: E402

FIXTURE = json.loads((ROOT / "ai" / "fixtures" / "advise_society.json").read_text())
FIELDS = ("guestMessage", "residentMessage", "signTexts", "postCards")


def society(language="en"):
    req = copy.deepcopy({k: v for k, v in FIXTURE.items() if not k.startswith("_")})
    req["language"] = language
    return req


def all_text(texts):
    return [texts["guestMessage"], texts["residentMessage"], *(s["text"] for s in texts["signTexts"]), *(c["text"] for c in texts["postCards"])]


def assert_texts(texts, req):
    plan = req["eventPlan"]
    assert len(texts["guestMessage"]) <= 700 and texts["guestMessage"]
    assert len(texts["residentMessage"]) <= 500 and texts["residentMessage"]
    assert [s["id"] for s in texts["signTexts"]] == [s["id"] for s in plan["signs"]]
    assert [c["id"] for c in texts["postCards"]] == [p["id"] for p in plan["posts"]]
    assert all(1 <= len(s["text"].split()) <= 4 for s in texts["signTexts"])
    assert all(len(c["text"].split("\n")) <= 2 for c in texts["postCards"])
    allowed = allowed_numbers(req)
    for text in all_text(texts):
        assert not invented(text, allowed), (text, invented(text, allowed))


def test_clock_adds_minutes_to_the_start_time():
    assert clock("19:00", 20) == "19:20"
    assert clock("23:30", 45) == "00:15"
    assert clock(None, 20) == "+20 min"


def test_numbers_in_reads_commas_clocks_and_devanagari_digits():
    assert numbers_in("1,200 cars by 19:20") == {1200.0, 19.0, 20.0}
    assert numbers_in("पार्किंग ३०") == {30.0}


@pytest.mark.parametrize("language", ["en", "hi"])
def test_template_gives_all_four_texts_with_only_input_numbers(language):
    req = society(language)
    texts = template_texts(req, language)
    assert_texts(texts, req)
    assert "19:00" in texts["guestMessage"]
    assert "Parking A" in texts["guestMessage"] and "(30)" in texts["guestMessage"]
    assert "19:20" in texts["guestMessage"]  # Parking A full at minute 20


def test_hindi_template_is_in_devanagari():
    texts = template_texts(society("hi"), "hi")
    assert sum(1 for ch in texts["guestMessage"] if "ऀ" <= ch <= "ॿ") > 50
    assert texts["signTexts"][2]["text"] == "पार्किंग A"


def test_overflow_cars_are_mentioned_only_when_there_are_some():
    req = society()
    assert "will not find a space" not in template_texts(req, "en")["guestMessage"]
    req["eventPlan"]["overflowCars"] = 50
    assert "About 50 cars will not find a space" in template_texts(req, "en")["guestMessage"]


@pytest.mark.parametrize("language", ["en", "hi"])
def test_fallback_plan_carries_the_four_texts(language):
    plan = build_plan(society(language))
    assert plan["model"] == "fallback"
    for f in FIELDS:
        assert f in plan
    assert_texts(plan, society(language))


def test_fallback_without_an_event_plan_has_no_event_texts():
    req = society()
    del req["eventPlan"]
    plan = build_plan(req)
    assert not any(f in plan for f in FIELDS)


def test_model_texts_are_kept_when_they_pass():
    req = society()
    data = {
        "guestMessage": "New Year evening at Shanti Vihar from 19:00. Come in by the Main gate. Park in Parking A (30), then Parking B (40).",
        "residentMessage": "Please keep the Inner loop clear from 19:00 to 20:00.",
        "signTexts": [{"id": "S1", "text": "Event lawn"}, {"id": "S2", "text": "Event lawn"}, {"id": "S3", "text": "Parking A"}],
        "postCards": [{"id": f"V{i}", "text": "Keep people moving\n19:00 to 20:05"} for i in range(1, 5)],
    }
    texts, replaced = check_texts(data, req, "en")
    assert replaced == []
    assert texts["guestMessage"].startswith("New Year evening")


def test_model_texts_with_invented_numbers_or_arrows_fall_back_field_by_field():
    req = society()
    data = {
        "guestMessage": "Parking A has 45 spaces.",  # 45 is not in the plan
        "residentMessage": "Please keep the Inner loop clear from 19:00 to 20:00.",
        "signTexts": [{"id": "S1", "text": "Event lawn →"}, {"id": "S2", "text": "This way to the event lawn please"}, {"id": "S3", "text": "Parking A"}],
        "postCards": [{"id": "V1", "text": "a\nb\nc"}],
    }
    texts, replaced = check_texts(data, req, "en")
    assert set(replaced) == {"guestMessage", "signTexts", "postCards"}
    assert texts["residentMessage"].startswith("Please keep")
    template = template_texts(req, "en")
    assert texts["guestMessage"] == template["guestMessage"]
    assert texts["signTexts"][0]["text"] == template["signTexts"][0]["text"]
    assert texts["signTexts"][2]["text"] == "Parking A"
    assert_texts(texts, req)


def test_hindi_request_rejects_english_model_texts():
    req = society("hi")
    data = {"guestMessage": "Please come at 19:00.", "residentMessage": "Keep roads clear.", "signTexts": [], "postCards": []}
    _, replaced = check_texts(data, req, "hi")
    assert set(replaced) == set(FIELDS)


def test_make_plan_adds_event_texts_to_a_model_plan():
    req = society()
    reply = {
        "summary": "A calm evening; parking is the main thing to manage.",
        "changes": ["Send cars to Parking B once Parking A is full."],
        "volunteerSpots": [{"p": {"x": 40, "y": -80}, "note": "At the drop-off."}],
        "announcements": ["Please follow the volunteers."],
        "guestMessage": "New Year evening from 19:00. Please park in Parking A, then Parking B.",
    }
    plan, _ = make_plan(req, lambda i, t, s: (json.dumps(reply), "adaption:test"))
    assert plan["model"] == "adaption:test"
    assert plan["guestMessage"] == reply["guestMessage"]
    assert_texts(plan, req)  # the missing three came from the template


def test_prompt_carries_the_event_plan_with_clock_times():
    from advisor.plan_prompt import build_prompt

    _, text = build_prompt(society("hi"))
    for needle in ["EVENT PLAN", "Parking A: 30 spaces", "full at 19:20", "S3: parking banner", "V3: 1 people", "guestMessage", "Hindi"]:
        assert needle in text, needle


def test_check_request_drops_a_broken_event_plan():
    req = society()
    req["eventPlan"] = {"signs": "not a list"}
    assert "eventPlan" not in check_request(req)


# ---------------------------------------------------------------- C21: the safe limit as the app shows it


def with_limit(safe_limit=1852, low=1600, high=1700):
    req = society()
    req["eventPlan"]["safeLimit"] = safe_limit
    if low is not None:
        req["eventPlan"]["safeLimitRange"] = {"low": low, "high": high}
    return req


def test_limit_text_matches_the_app():
    from advisor.event_texts import limit_text

    assert limit_text(with_limit()["eventPlan"]) == "1,600 to 1,700"
    assert limit_text(with_limit(low=1700, high=1700)["eventPlan"]) == "1,700"
    assert limit_text(with_limit(733, None)["eventPlan"]) == "730"
    assert limit_text(with_limit(1850, None)["eventPlan"]) == "1,900"  # rounds half up, as Math.round does
    assert limit_text(with_limit(None, None)["eventPlan"]) == ""


def test_prompt_gives_the_limit_as_the_app_shows_it_never_the_raw_figure():
    from advisor.plan_prompt import build_prompt

    _, text = build_prompt(with_limit())
    assert "about 1,600 to 1,700 people if most of them arrive close together" in text
    assert "1852" not in text and "1,852" not in text
    _, unchecked = build_prompt(with_limit(None, None))
    assert "Safe limit: not checked yet" in unchecked


def test_a_summary_with_the_raw_limit_falls_back_and_the_shown_one_passes():
    req = with_limit()
    base = {
        "changes": ["Send cars to Parking B once Parking A is full."],
        "volunteerSpots": [{"p": {"x": 40, "y": -80}, "note": "At the drop-off."}],
        "announcements": ["Please follow the volunteers."],
    }
    raw = dict(base, summary="This layout is safe for 1852 people.")
    plan, note = make_plan(req, lambda i, t, s: (json.dumps(raw), "adaption:test"))
    assert plan["summary"] == build_plan(req)["summary"] and "template for summary" in note
    shown = dict(base, summary="This layout holds about 1,600 to 1,700 people in the same time.")
    plan, _ = make_plan(req, lambda i, t, s: (json.dumps(shown), "adaption:test"))
    assert plan["summary"] == shown["summary"]
    assert 1852 not in allowed_numbers(req)
