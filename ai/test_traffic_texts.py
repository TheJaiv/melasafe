"""Tests for the traffic advisory and arrival-slot messages (task C15).
Run: ai/.venv/bin/python -m pytest ai/test_traffic_texts.py

Fixture: a made-up lakeside temple with named roads, two unnamed lanes, a traffic plan and four
arrival slots (ai/fixtures/advise_traffic.json). No test calls Adaption.
"""

import copy
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "ai"))

from advisor.event_texts import invented, numbers_in  # noqa: E402
from advisor.fallback import build_plan  # noqa: E402
from advisor.plan import check_request, make_plan  # noqa: E402
from advisor.plan_prompt import build_prompt  # noqa: E402
from advisor.traffic_texts import (  # noqa: E402
    allowed_traffic_numbers,
    check_traffic_texts,
    invented_roads,
    template_traffic_texts,
)

FIXTURE = json.loads((ROOT / "ai" / "fixtures" / "advise_traffic.json").read_text())
ROAD_NAMES = {"Ajmer Road", "Brahma Temple Road", "Badi Basti", "Gau Ghat Marg"}


def temple(language="en"):
    req = copy.deepcopy({k: v for k, v in FIXTURE.items() if not k.startswith("_")})
    req["language"] = language
    return check_request(req)


def texts_of(t):
    return [t["trafficAdvisory"], *(m["text"] for m in t["slotMessages"])]


def assert_traffic_texts(t, req):
    assert t["trafficAdvisory"] and len(t["trafficAdvisory"]) <= 900
    assert [m["fromMin"] for m in t["slotMessages"]] == [s["fromMin"] for s in req["slots"]]
    allowed = allowed_traffic_numbers(req)
    for text in texts_of(t):
        assert text and len(text) <= 900
        assert not invented(text, allowed), (text, invented(text, allowed))
        assert not invented_roads(text, req), (text, invented_roads(text, req))
    for m in t["slotMessages"]:
        assert len(m["text"]) <= 300


# ---------------------------------------------------------------- templates


@pytest.mark.parametrize("language", ["en", "hi"])
def test_templates_use_only_the_inputs_roads_and_numbers(language):
    req = temple(language)
    t = template_traffic_texts(req, language)
    assert_traffic_texts(t, req)


def test_english_advisory_has_every_part_police_publish():
    t = template_traffic_texts(temple(), "en")["trafficAdvisory"]
    assert "05:00 to 09:00" in t  # window: 30 min before arrivals start, to the end
    assert "Closed to vehicles: Brahma Temple Road" in t
    assert "Traffic from Ajmer to the ghats: go by Ajmer Road and Gau Ghat Marg" in t
    assert "every 10 minutes" in t
    assert "Keep the ambulance route clear" in t
    assert t.endswith("On foot: use the footpaths and follow the volunteers.")
    # Only road names from the layout; the unnamed lanes are "marked on the map".
    assert {n for n in ROAD_NAMES if n in t} == ROAD_NAMES


def test_hindi_advisory_is_in_hindi_and_keeps_road_names():
    t = template_traffic_texts(temple("hi"), "hi")["trafficAdvisory"]
    assert "यातायात सूचना" in t and "एम्बुलेंस" in t
    assert "Brahma Temple Road" in t and "हर 10 मिनट" in t
    assert sum(1 for ch in t if "ऀ" <= ch <= "ॿ") > 150


def test_unnamed_roads_are_never_given_a_name():
    req = temple()
    req["trafficPlan"]["closedSegments"] = ["s5"]  # an unnamed lane only
    t = template_traffic_texts(req, "en")["trafficAdvisory"]
    assert "Closed to vehicles: the stretches marked on the map." in t


@pytest.mark.parametrize("language", ["en", "hi"])
def test_slot_messages_give_clock_times_gate_parking_and_why(language):
    req = temple(language)
    msgs = template_traffic_texts(req, language)["slotMessages"]
    first, last = msgs[0]["text"], msgs[-1]["text"]
    assert "05:30" in first and "06:00" in first
    assert "Mela ground parking" in first
    assert "parking" not in last.lower()  # the last slot has no lot
    if language == "en":
        assert "Enter by the main gate." in first and "nobody waits long at the gate" in first
    else:
        assert "Main gate से अंदर आएँ" in first and "इंतज़ार" in first


def test_only_the_fields_asked_for():
    req = temple()
    del req["slots"]
    assert set(template_traffic_texts(req, "en")) == {"trafficAdvisory"}
    req = temple()
    del req["trafficPlan"]
    assert set(template_traffic_texts(req, "en")) == {"slotMessages"}


# ---------------------------------------------------------------- checking the model's texts

GOOD = {
    "trafficAdvisory": "Traffic advisory for Kartik Purnima, 05:00 to 09:00. Brahma Temple Road is closed to vehicles. "
    "Traffic from Ajmer to the ghats: use Ajmer Road and Gau Ghat Marg. Park at the remote parking on Ajmer Road; "
    "a shuttle runs every 10 minutes. Keep the ambulance route clear. On foot: use the footpaths.",
    "slotMessages": [
        {"fromMin": 30, "text": "Kartik Purnima: please come between 5:30 and 6:00 AM, enter by the Main gate and park in Mela ground parking."},
        {"fromMin": 60, "text": "Please come between 06:00 and 06:30 by the Main gate; park in School parking."},
        {"fromMin": 90, "text": "Please come between 06:30 and 07:00 by the Main gate, so nobody waits at the gate."},
        {"fromMin": 120, "text": "Please come between 07:00 and 07:30 by the Main gate."},
    ],
}


def test_good_model_texts_are_kept():
    req = temple()
    out, replaced = check_traffic_texts(copy.deepcopy(GOOD), req, "en")
    assert replaced == []
    assert out["trafficAdvisory"] == GOOD["trafficAdvisory"]
    assert [m["text"] for m in out["slotMessages"]] == [m["text"] for m in GOOD["slotMessages"]]


@pytest.mark.parametrize(
    "bad",
    [
        "Station Road is closed to vehicles. Keep the ambulance route clear.",  # a road not in the layout
        "Ajmer Road is closed from 05:00 for 25,000 visitors. Keep the ambulance route clear.",  # a number not in the input
        "Brahma Temple Road is closed to vehicles from 05:00 to 09:00.",  # no ambulance line
        "x" * 901,
        "ब्रह्मा मंदिर मार्ग बंद रहेगा। एम्बुलेंस का रास्ता खाली रखें।",  # Hindi in an English plan
    ],
)
def test_bad_advisory_is_replaced_by_the_template(bad):
    req = temple()
    data = copy.deepcopy(GOOD)
    data["trafficAdvisory"] = bad
    out, replaced = check_traffic_texts(data, req, "en")
    assert replaced == ["trafficAdvisory"]
    assert out["trafficAdvisory"] == template_traffic_texts(req, "en")["trafficAdvisory"]


def test_a_slot_message_with_the_wrong_time_is_replaced_alone():
    req = temple()
    data = copy.deepcopy(GOOD)
    data["slotMessages"][1]["text"] = "Please come between 06:30 and 07:00 by the Main gate."  # slot 2 starts 06:00
    out, replaced = check_traffic_texts(data, req, "en")
    assert replaced == ["slotMessages"]
    assert out["slotMessages"][0]["text"] == GOOD["slotMessages"][0]["text"]
    assert out["slotMessages"][1]["text"] == template_traffic_texts(req, "en")["slotMessages"][1]["text"]


def test_missing_slot_messages_come_from_the_template():
    req = temple()
    data = copy.deepcopy(GOOD)
    data["slotMessages"] = data["slotMessages"][:2]
    out, replaced = check_traffic_texts(data, req, "en")
    assert "slotMessages" in replaced and len(out["slotMessages"]) == 4


def test_hindi_model_text_with_devanagari_digits_is_checked():
    req = temple("hi")
    data = {
        "trafficAdvisory": "यातायात सूचना: Kartik Purnima, ०५:०० से ०९:०० तक। Brahma Temple Road वाहनों के लिए बंद रहेगी। "
        "एम्बुलेंस का रास्ता Ajmer Road और Gau Ghat Marg हमेशा खाली रखें।",
        "slotMessages": [{"fromMin": s["fromMin"], "text": f"कृपया {s['fromMin']} मिनट पर आएँ"} for s in req["slots"]],
    }
    out, replaced = check_traffic_texts(data, req, "hi")
    assert out["trafficAdvisory"] == data["trafficAdvisory"]
    assert replaced == ["slotMessages"]  # no clock time in them: templates instead
    assert numbers_in("०५:३०") == {5.0, 30.0}


# ---------------------------------------------------------------- the whole request


def fake_ask(reply):
    def ask(instructions, text, timeout):
        return json.dumps(reply, ensure_ascii=False), "adaption:test"

    return ask


BASE = {
    "summary": "The main gate gets crowded at 06:00.",
    "changes": ["Open the exit gate early."],
    "volunteerSpots": [{"p": {"x": -16, "y": 42}, "note": "Keep people moving."}],
    "announcements": ["Please walk slowly."],
}


def test_make_plan_adds_the_model_texts():
    req = temple()
    plan, note = make_plan(req, fake_ask({**BASE, **GOOD}), 35)
    assert note == "try 1" and plan["model"] == "adaption:test"
    assert plan["trafficAdvisory"] == GOOD["trafficAdvisory"]
    assert len(plan["slotMessages"]) == 4


def test_fallback_plan_has_the_templates():
    req = temple("hi")
    plan = build_plan(req)
    assert plan["model"] == "fallback"
    assert_traffic_texts(plan, req)
    assert "यातायात सूचना" in plan["trafficAdvisory"]


def test_prompt_lists_roads_and_slot_times():
    _, prompt = build_prompt(temple())
    assert "TRAFFIC PLAN AND ARRIVAL SLOTS" in prompt
    assert "Closed to vehicles (a walking zone): Brahma Temple Road." in prompt
    assert "- fromMin 60: 06:00 to 06:30" in prompt
    assert '"trafficAdvisory"' in prompt and '"slotMessages"' in prompt


def test_unusable_traffic_input_is_ignored():
    req = copy.deepcopy({k: v for k, v in FIXTURE.items() if not k.startswith("_")})
    req["trafficPlan"] = {"closedSegments": "s3"}
    req["slots"] = [{"gateId": "gate-main"}]
    req = check_request(req)
    assert "trafficPlan" not in req and "slots" not in req
    plan = build_plan(req)
    assert "trafficAdvisory" not in plan and "slotMessages" not in plan
