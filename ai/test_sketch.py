"""Tests for /api/sketch (task C10). Run: ai/.venv/bin/python -m pytest ai/test_sketch.py

The model is faked, except in test_live_drawing, which calls Adaption and runs
only with RUN_LIVE=1 (it reads the key from .env).
"""

import base64
import io
import json
import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "ai"))
sys.path.insert(0, str(ROOT / "api"))

from advisor.sketch import SketchError, check_request, image_size, merge_lines, parse_sketch, read_sketch  # noqa: E402

PNG = (ROOT / "ai" / "fixtures" / "sketch_temple.png").read_bytes()
PNG_URL = "data:image/png;base64," + base64.b64encode(PNG).decode()


def reply(*elements):
    return json.dumps({"elements": list(elements)})


def test_image_size_reads_png_and_jpeg():
    assert image_size(PNG) == (1200, 900)
    PIL = pytest.importorskip("PIL.Image")
    buf = io.BytesIO()
    PIL.new("RGB", (640, 480), "white").save(buf, "JPEG")
    assert image_size(buf.getvalue()) == (640, 480)


def test_check_request_takes_height_from_the_image():
    req = check_request({"image": PNG_URL, "widthM": 120})
    assert req["widthM"] == 120 and req["heightM"] == 90


@pytest.mark.parametrize(
    "body",
    [
        {"image": PNG_URL},
        {"image": PNG_URL, "widthM": 1},
        {"image": "not a data url", "widthM": 100},
        {"image": "data:image/gif;base64,R0lGOD", "widthM": 100},
        [],
    ],
)
def test_check_request_rejects_bad_input(body):
    with pytest.raises(ValueError):
        check_request(body)


def test_parse_converts_the_grid_to_metres_around_the_centre():
    text = reply({"kind": "gate", "points": [[450, 1000], [550, 1000]], "label": "Main gate", "role": "entry"})
    [gate] = parse_sketch(text, 100, 80)
    assert gate["id"] == "gate-1" and gate["kind"] == "gate"
    assert gate["points"] == [{"x": -5, "y": -40}, {"x": 5, "y": -40}]
    assert gate["width"] == 10 and gate["role"] == "entry" and gate["label"] == "Main gate"


def test_parse_merges_wall_pieces_that_meet():
    text = reply(
        {"kind": "wall", "points": [[100, 100], [900, 100]]},
        {"kind": "wall", "points": [[900, 100], [900, 900]]},
        {"kind": "wall", "points": [[100, 900], [100, 101]]},
        {"kind": "wall", "points": [[500, 500], [600, 500]]},
    )
    walls = [e for e in parse_sketch(text, 100, 100) if e["kind"] == "wall"]
    assert len(walls) == 2
    assert len(walls[0]["points"]) == 4


def test_merge_lines_reverses_pieces_when_needed():
    a = [{"x": 0, "y": 0}, {"x": 1, "y": 0}]
    b = [{"x": 2, "y": 0}, {"x": 1, "y": 0}]
    assert merge_lines([a, b], 0.01) == [[{"x": 0, "y": 0}, {"x": 1, "y": 0}, {"x": 2, "y": 0}]]


def test_parse_turns_two_corners_into_a_box_and_sizes_parking():
    text = reply({"kind": "parking", "points": [[0, 0], [500, 500]], "label": "P"}, {"kind": "spawn", "points": [[0, 0], [100, 0]]})
    parking, spawn = parse_sketch(text, 100, 100)
    assert len(parking["points"]) == 4
    assert parking["capacity"] == 100  # 50 x 50 m / 25 m² per car
    assert spawn["points"] == [{"x": -45, "y": 50}]


def test_parse_drops_unknown_kinds_and_bad_points():
    text = reply({"kind": "road", "points": [[0, 0], [1000, 0]]}, {"kind": "wall", "points": [[0, "a"]]}, {"kind": "target", "points": [[1, 1]]})
    with pytest.raises(ValueError):
        parse_sketch(text, 100, 100)


def test_read_sketch_retries_once_then_gives_up():
    calls = []

    def ask(parts, timeout):
        calls.append(parts)
        return "no idea", "adaption:test"

    req = check_request({"image": PNG_URL, "widthM": 120})
    with pytest.raises(SketchError):
        read_sketch(req, ask)
    assert len(calls) == 2
    assert calls[0][1] == {"type": "input_image", "image_url": PNG_URL}


def test_read_sketch_returns_elements_and_scale():
    def ask(parts, timeout):
        return "```json\n" + reply({"kind": "wall", "points": [[0, 0], [1000, 0]]}) + "\n```", "adaption:test"

    result, note = read_sketch(check_request({"image": PNG_URL, "widthM": 120}), ask)
    assert result["model"] == "adaption:test" and result["widthM"] == 120 and result["heightM"] == 90
    assert result["elements"][0]["points"] == [{"x": -60, "y": 45}, {"x": 60, "y": 45}]


@pytest.mark.skipif(os.environ.get("RUN_LIVE") != "1", reason="calls Adaption; run with RUN_LIVE=1")
def test_live_drawing_gives_the_right_gates_and_walls():
    from dotenv import load_dotenv

    load_dotenv(ROOT / ".env")
    import sketch

    result, note = read_sketch(check_request({"image": PNG_URL, "widthM": 120}), sketch.ask_adaption)
    kinds = [e["kind"] for e in result["elements"]]
    print(note, json.dumps(result["elements"], indent=1))
    assert kinds.count("gate") == 2
    assert kinds.count("wall") == 2
    assert kinds.count("target") == 1
    assert kinds.count("stall") == 1
    gates = {e["label"].lower(): e for e in result["elements"] if e["kind"] == "gate"}
    main = next(g for label, g in gates.items() if "main" in label)
    assert main["points"][0]["y"] < -25  # on the south wall, at y = -30 m


# ---------------------------------------------------------------- C12: roads, drop-offs, society plans

from advisor.sketch import add_dropoffs, parse_roads  # noqa: E402

SOCIETY_PNG = (ROOT / "public" / "demos" / "society-plan.png").read_bytes()
SOCIETY_URL = "data:image/png;base64," + base64.b64encode(SOCIETY_PNG).decode()
SOCIETY_WIDTH_M = 1700 / 6  # the sample plan is drawn at 6 px per metre


def test_parse_roads_converts_and_drops_bad_ones():
    text = json.dumps(
        {
            "elements": [],
            "roads": [
                {"points": [[0, 1000], [1000, 1000]], "name": "Link Road"},
                {"points": [[500, 500]], "name": "too short"},
                {"points": [[500, 500], [500, 501]]},
                "nonsense",
                {"points": [[100, 100], [900, 100], [900, 900], [100, 900], [100, 100]], "name": "Inner loop"},
            ],
        }
    )
    roads = parse_roads(text, 100, 80)
    assert roads[0] == {"points": [{"x": -50, "y": -40}, {"x": 50, "y": -40}], "name": "Link Road"}
    assert [r["name"] for r in roads] == ["Link Road", "Inner loop"]  # a closed loop is a road too
    assert parse_roads("no json", 100, 80) == []


def test_add_dropoffs_puts_one_on_the_road_by_each_gate():
    gate = {"id": "gate-1", "kind": "gate", "points": [{"x": -3, "y": -30}, {"x": 3, "y": -30}], "label": "Main gate"}
    far = {"id": "gate-2", "kind": "gate", "points": [{"x": -3, "y": 30}, {"x": 3, "y": 30}]}
    road = {"points": [{"x": -100, "y": -40}, {"x": 100, "y": -40}], "name": "Link Road"}
    out = add_dropoffs([gate, far], [road])
    drops = [e for e in out if e["kind"] == "dropoff"]
    assert drops == [{"id": "dropoff-1", "kind": "dropoff", "points": [{"x": 0, "y": -40}], "label": "Drop-off by Main gate"}]
    assert add_dropoffs(out, [road]) == out  # not twice


def test_read_sketch_returns_roads_too():
    def ask(parts, timeout):
        return json.dumps({"elements": [{"kind": "gate", "points": [[490, 900], [510, 900]]}], "roads": [{"points": [[0, 950], [1000, 950]]}]}), "adaption:test"

    result, _ = read_sketch(check_request({"image": PNG_URL, "widthM": 120}), ask)
    assert len(result["roads"]) == 1
    assert [e["kind"] for e in result["elements"]] == ["gate", "dropoff"]


@pytest.mark.skipif(os.environ.get("RUN_LIVE") != "1", reason="calls Adaption; run with RUN_LIVE=1")
def test_live_society_plan_gives_towers_parking_gate_and_roads():
    from dotenv import load_dotenv

    load_dotenv(ROOT / ".env")
    import sketch

    result, note = read_sketch(check_request({"image": SOCIETY_URL, "widthM": SOCIETY_WIDTH_M}), sketch.ask_adaption, timeout_s=90)
    kinds = [e["kind"] for e in result["elements"]]
    print(note, {k: kinds.count(k) for k in set(kinds)}, len(result["roads"]), "roads")
    print(json.dumps([(e["kind"], e.get("label", "")) for e in result["elements"]]))
    assert kinds.count("stall") >= 3
    assert kinds.count("parking") >= 1
    assert kinds.count("gate") >= 1
    assert len(result["roads"]) >= 2
