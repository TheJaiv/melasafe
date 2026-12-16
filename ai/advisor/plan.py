"""Ask the model for a safety plan, check its JSON, retry once, else fall back (task C03)."""

import json
import math
import re
import time
from typing import Callable, Tuple

from .contracts import LANGUAGES, AdviseRequest, SafetyPlan
from .event_texts import allowed_numbers, check_texts, invented, numbers_in
from .fallback import build_plan
from .plan_prompt import build_prompt
from .traffic_texts import check_traffic_texts

# ask(instructions, input, timeout_seconds) -> (text, model label such as "adaption:gemma-4-31b-it")
Ask = Callable[[str, str, float], Tuple[str, str]]

MIN_SECONDS_FOR_A_TRY = 4
MAX_CHANGES = 6
MAX_SPOTS = 8
MAX_ANNOUNCEMENTS = 6
SPOT_MARGIN_M = 100

ID_LIKE = re.compile(r"\b[A-Za-z]+\d+(?:-\d+)*\b")

RETRY_NOTE = "\n\nYour previous answer could not be used. Reply with the JSON object only, in the language asked for."

# Unicode blocks for each language's script; English must be mostly Latin letters.
SCRIPTS = {
    "hi": ("ऀ", "ॿ"),
    "mr": ("ऀ", "ॿ"),
    "gu": ("઀", "૿"),
    "ta": ("஀", "௿"),
    "bn": ("ঀ", "৿"),
}


class RequestError(ValueError):
    """The AdviseRequest is missing something we need."""


def check_request(req) -> AdviseRequest:
    if not isinstance(req, dict):
        raise RequestError("body must be a JSON object")
    layout = req.get("layout")
    if not isinstance(layout, dict) or not isinstance(layout.get("elements"), list):
        raise RequestError("layout with elements is required")
    if not isinstance(req.get("scenario"), dict):
        raise RequestError("scenario is required")
    before = req.get("before")
    if not isinstance(before, dict) or not isinstance(before.get("peakDensity"), (int, float)):
        raise RequestError("before metrics are required")
    if req.get("language") not in LANGUAGES:
        req["language"] = "en"
    plan = req.get("eventPlan")
    if plan is not None and not (
        isinstance(plan, dict) and all(isinstance(plan.get(k, []), list) for k in ("parking", "signs", "posts", "timeline"))
    ):
        del req["eventPlan"]  # unusable: answer as if it were not sent
    traffic = req.get("trafficPlan")
    if traffic is not None and not (
        isinstance(traffic, dict)
        and all(isinstance(traffic.get(k, []), list) for k in ("closedSegments", "oneWay", "noParking", "emergencyRoute", "diversions"))
        and isinstance((req["layout"].get("roads") or {}).get("segments", []), list)
    ):
        del req["trafficPlan"]
    slots = req.get("slots")
    if slots is not None and not (
        isinstance(slots, list) and slots and all(isinstance(s, dict) and isinstance(s.get("fromMin"), (int, float)) for s in slots)
    ):
        del req["slots"]
    return req


def _strings(value, name, limit):
    if not isinstance(value, list):
        raise ValueError(f"{name} must be a list")
    items = [v.strip() for v in value if isinstance(v, str) and v.strip()]
    if not items:
        raise ValueError(f"{name} is empty")
    return items[:limit]


def _number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _spots(value, layout):
    if not isinstance(value, list):
        raise ValueError("volunteerSpots must be a list")
    area = layout.get("walkArea") or {}
    lo, hi = area.get("min"), area.get("max")
    out = []
    for item in value:
        if not isinstance(item, dict):
            continue
        p = item.get("p") if isinstance(item.get("p"), dict) else item
        x, y, note = p.get("x"), p.get("y"), item.get("note")
        if not (_number(x) and _number(y) and isinstance(note, str) and note.strip()):
            continue
        if lo and hi and not (lo["x"] - SPOT_MARGIN_M <= x <= hi["x"] + SPOT_MARGIN_M and lo["y"] - SPOT_MARGIN_M <= y <= hi["y"] + SPOT_MARGIN_M):
            continue
        out.append({"p": {"x": x, "y": y}, "note": note.strip()})
    return out[:MAX_SPOTS]


def _check_language(language, texts):
    letters = [ch for t in texts for ch in t if ch.isalpha()]
    if not letters:
        raise ValueError("no text")
    if language in SCRIPTS:
        lo, hi = SCRIPTS[language]
        share = sum(1 for ch in letters if lo <= ch <= hi) / len(letters)
        if share < 0.5:
            raise ValueError(f"plan is not in {language}")
    else:
        share = sum(1 for ch in letters if ch.isascii()) / len(letters)
        if share < 0.8:
            raise ValueError("plan is not in English")


def prompt_numbers(req: AdviseRequest) -> set:
    """Every number the model was given (task C21), also rounded as a writer would: 98.8 -> 99 or 98."""
    instructions, prompt = build_prompt(req)
    # Ids such as road "w104-0" or banner "S12" are not numbers a reader is given.
    text = ID_LIKE.sub(" ", instructions + "\n" + prompt)
    allowed = set()
    for n in numbers_in(text):
        allowed.update({n, float(round(n)), float(round(n, 1)), float(math.floor(n)), float(math.ceil(n))})
    if req.get("eventPlan"):
        allowed |= allowed_numbers(req)
    return allowed


def check_numbers(plan: SafetyPlan, req: AdviseRequest) -> list:
    """Each of summary, changes, volunteer notes and announcements with a number the model was not given
    is replaced, as a whole part, by the template's (task C21). Returns the parts replaced."""
    allowed = prompt_numbers(req)
    template, replaced = None, []
    parts = {
        "summary": [plan["summary"]],
        "changes": plan["changes"],
        "volunteerSpots": [s["note"] for s in plan["volunteerSpots"]],
        "announcements": plan["announcements"],
    }
    for key, texts in parts.items():
        if any(invented(t, allowed) for t in texts):
            template = template or build_plan(req)
            plan[key] = template[key]
            replaced.append(key)
    return replaced


def parse_plan(text: str, req: AdviseRequest, model: str) -> SafetyPlan:
    """Turn the model's reply into a SafetyPlan, or raise ValueError."""
    return _parse_plan(text, req, model)[0]


def _parse_plan(text: str, req: AdviseRequest, model: str):
    """(plan, the parts that came from the template)."""
    body = re.sub(r"^\s*```(?:json)?|```\s*$", "", text or "").strip()
    start, end = body.find("{"), body.rfind("}")
    if start < 0 or end <= start:
        raise ValueError("no JSON object in the reply")
    data = json.loads(body[start : end + 1])
    if not isinstance(data, dict):
        raise ValueError("reply is not a JSON object")

    summary = data.get("summary")
    if not isinstance(summary, str) or not summary.strip():
        raise ValueError("summary is missing")
    changes = _strings(data.get("changes"), "changes", MAX_CHANGES)
    announcements = _strings(data.get("announcements"), "announcements", MAX_ANNOUNCEMENTS)
    spots = _spots(data.get("volunteerSpots", []), req["layout"])
    _check_language(req["language"], [summary, *changes, *announcements, *(s["note"] for s in spots)])

    plan = {
        "language": req["language"],
        "summary": summary.strip(),
        "changes": changes,
        "volunteerSpots": spots,
        "announcements": announcements,
        "model": model,
    }
    replaced = check_numbers(plan, req)
    if req.get("eventPlan"):
        texts, more = check_texts(data, req, req["language"])
        plan.update(texts)
        replaced += more
    if req.get("trafficPlan") or req.get("slots"):
        texts, more = check_traffic_texts(data, req, req["language"])
        plan.update(texts)
        replaced += more
    return plan, replaced


def make_plan(req: AdviseRequest, ask: Ask, timeout_s: float = 20, clock=time.monotonic) -> Tuple[SafetyPlan, str]:
    """Returns (plan, note). Tries the model twice at most within timeout_s, then the template."""
    start = clock()
    instructions, prompt = build_prompt(req)
    errors = []
    for attempt in range(2):
        remaining = timeout_s - (clock() - start)
        if remaining < MIN_SECONDS_FOR_A_TRY:
            errors.append("out of time")
            break
        try:
            text, model = ask(instructions, prompt if attempt == 0 else prompt + RETRY_NOTE, remaining)
            plan, replaced = _parse_plan(text, req, model)
            return plan, f"try {attempt + 1}" + (f"; template for {', '.join(replaced)}" if replaced else "")
        except Exception as e:  # any failure of the model or its answer: try again, then fall back
            errors.append(f"{type(e).__name__}: {str(e)[:80]}" if isinstance(e, ValueError) else type(e).__name__)
    return build_plan(req), "fallback after " + "; ".join(errors)
