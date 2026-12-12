"""Traffic advisory and arrival-slot messages (task C15), in English or Hindi.

From AdviseRequest.trafficPlan:
  trafficAdvisory  the advisory police publish before big events, at most 900 characters: time window,
                   roads closed to vehicles, where traffic goes instead, where to park and how often the
                   shuttle runs, the ambulance route to keep clear, one line for people on foot
From AdviseRequest.slots:
  slotMessages     one per slot, at most 300 characters: clock times, gate, parking, and why

Road names come only from layout.roads; numbers only from the scenario, the slots, the traffic plan
and the element labels. The model's texts are checked with `check_traffic_texts`; a text that fails
(an invented road or number, too long, wrong language, no ambulance line) is replaced by the template.
The English templates follow the app's on-device ones (src/app/trafficText.ts, lane B).
"""

import math
import re

from .event_texts import clock, invented, numbers_in

ADVISORY_MAX = 900
SLOT_MESSAGE_MAX = 300

# Words that end a road's name, for spotting a road the model made up ("Station Road").
ROAD_WORDS = r"(?:Road|Rd|Marg|Street|St|Lane|Path|Gali|Galli|Chowk|Bypass|Highway|Bazar|Bazaar|Circle|Avenue)"
ROAD_PHRASE = re.compile(r"\b((?:[A-Z][\w'.-]*\s+){1,4}" + ROAD_WORDS + r")\b")
AMBULANCE = {"en": re.compile(r"ambulance|emergency", re.I), "hi": re.compile(r"एम्बुलेंस|एंबुलेंस|आपात")}

TEXT = {
    "en": {
        "head": "Traffic advisory, {event}, {t0} to {t1}.",
        "marked": "{names} ({what} marked on the map)",
        "marked_none": "the {what} marked on the map",
        "stretches": "stretches",
        "direction": "direction",
        "route": "route",
        "closed": "Closed to vehicles: {x}.",
        "one_way": "One way: {x}.",
        "diversion": "{label}: go by {x}.",
        "no_parking": "No parking on {x}.",
        "remote": "Park at the {label}{where}, where the main road enters the area; a shuttle runs to the venue every {n} minutes.",
        "remote_on": " on {names}",
        "ambulance": "Keep the ambulance route clear at all times: {x}.",
        "foot": "On foot: use the footpaths and follow the volunteers.",
        "and": " and ",
        "slot_when": "{event}: please come between {t0} and {t1}.",
        "slot_gate": "Enter by the {gate}.",
        "slot_lot": "If you drive, park in {lot}.",
        "slot_why": "Coming in your time slot means nobody waits long at the gate.",
        "gate": "gate",
        "parking": "the parking",
    },
    "hi": {
        "head": "यातायात सूचना: {event}, {t0} से {t1} तक।",
        "marked": "{names} (नक्शे पर चिह्नित {what})",
        "marked_none": "नक्शे पर चिह्नित {what}",
        "stretches": "हिस्से",
        "direction": "दिशा",
        "route": "रास्ता",
        "closed": "वाहनों के लिए बंद: {x}।",
        "one_way": "एकतरफ़ा: {x}।",
        "diversion": "{label}: {x} से जाएँ।",
        "no_parking": "{x} पर पार्किंग न करें।",
        "remote": "{label} में गाड़ी खड़ी करें{where}, जहाँ मुख्य सड़क इलाके में आती है; वहाँ से कार्यक्रम स्थल तक हर {n} मिनट में शटल चलेगी।",
        "remote_on": " ({names} पर)",
        "ambulance": "एम्बुलेंस का रास्ता हर समय खाली रखें: {x}।",
        "foot": "पैदल आने वाले फ़ुटपाथ पर चलें और स्वयंसेवकों के निर्देश मानें।",
        "and": " और ",
        "slot_when": "{event}: कृपया {t0} से {t1} के बीच आएँ।",
        "slot_gate": "{gate} से अंदर आएँ।",
        "slot_lot": "गाड़ी से आ रहे हैं तो {lot} में पार्क करें।",
        "slot_why": "अपने समय पर आने से गेट पर किसी को देर तक इंतज़ार नहीं करना पड़ेगा।",
        "gate": "गेट",
        "parking": "पार्किंग",
    },
}


DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def clock_forms(start, at_min) -> set:
    """A clock time as 24-hour and 12-hour text: {'19:20', '7:20'}."""
    hhmm = clock(start, at_min)
    m = re.match(r"^(\d{2}):(\d{2})$", hhmm)
    if not m:
        return {hhmm}
    return {hhmm, f"{int(m.group(1)) % 12 or 12}:{m.group(2)}"}


def _lang(language: str) -> str:
    return "hi" if language == "hi" else "en"


def _segments(req):
    return {s["id"]: s for s in ((req.get("layout") or {}).get("roads") or {}).get("segments", []) if isinstance(s, dict) and "id" in s}


def _named(req, ids, t) -> str:
    """Road names for segment ids, each once, in order: 'A, B and C', or '' if none has a name."""
    segs = _segments(req)
    names = []
    for i in ids:
        name = (segs.get(i) or {}).get("name")
        if name and name not in names:
            names.append(name)
    if len(names) <= 1:
        return names[0] if names else ""
    return ", ".join(names[:-1]) + t["and"] + names[-1]


def _label(req, element_id, fallback):
    for e in (req.get("layout") or {}).get("elements", []):
        if e.get("id") == element_id:
            return e.get("label") or fallback
    return fallback


def _clip(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    cut = text[: limit - 1]
    return re.sub(r"\s+\S*$", "", cut) + "…"


def window(req):
    """Advisory time window: 30 minutes before arrivals start, to the end of the run (as in the app)."""
    s = req.get("scenario") or {}
    start = s.get("startClock")
    return clock(start, max(0, s.get("arrivalStartMin", 0) - 30)), clock(start, s.get("durationMin", 0))


def remote_roads(req) -> list:
    rp = (req.get("trafficPlan") or {}).get("remoteParking")
    if not rp:
        return []
    return [s["id"] for s in _segments(req).values() if rp.get("nodeId") in (s.get("from"), s.get("to"))]


# ---------------------------------------------------------------- templates


def advisory_template(req, language: str) -> str:
    t = TEXT[_lang(language)]
    plan, scenario = req["trafficPlan"], req.get("scenario") or {}

    def marked(ids, what):
        names = _named(req, ids, t)
        return t["marked"].format(names=names, what=t[what]) if names else t["marked_none"].format(what=t[what])

    t0, t1 = window(req)
    lines = [t["head"].format(event=scenario.get("name", ""), t0=t0, t1=t1)]
    if plan.get("closedSegments"):
        lines.append(t["closed"].format(x=marked(plan["closedSegments"], "stretches")))
    for w in plan.get("oneWay", [])[:3]:
        lines.append(t["one_way"].format(x=marked([w.get("segmentId")], "direction")))
    for d in plan.get("diversions", []):
        lines.append(t["diversion"].format(label=d.get("label", ""), x=marked(d.get("via", []), "route")))
    if plan.get("noParking"):
        lines.append(t["no_parking"].format(x=marked(plan["noParking"], "stretches")))
    rp = plan.get("remoteParking")
    if rp:
        names = _named(req, remote_roads(req), t)
        label = rp.get("label", "")
        lines.append(t["remote"].format(label=label.lower() if language != "hi" else label, where=t["remote_on"].format(names=names) if names else "", n=rp.get("shuttleEveryMin")))
    if plan.get("emergencyRoute"):
        lines.append(t["ambulance"].format(x=marked(plan["emergencyRoute"], "route")))
    lines.append(t["foot"])
    return _clip(" ".join(lines), ADVISORY_MAX)


def slot_template(req, slot, language: str) -> str:
    t = TEXT[_lang(language)]
    s = req.get("scenario") or {}
    start = s.get("startClock")
    gate = _label(req, slot.get("gateId"), t["gate"])
    parts = [
        t["slot_when"].format(event=s.get("name", ""), t0=clock(start, slot.get("fromMin", 0)), t1=clock(start, slot.get("toMin", 0))),
        t["slot_gate"].format(gate=gate.lower() if language != "hi" else gate),
        t["slot_lot"].format(lot=_label(req, slot["lotId"], t["parking"])) if slot.get("lotId") else "",
        t["slot_why"],
    ]
    return " ".join(p for p in parts if p)[:SLOT_MESSAGE_MAX]


def template_traffic_texts(req, language: str) -> dict:
    out = {}
    if req.get("trafficPlan"):
        out["trafficAdvisory"] = advisory_template(req, language)
    if req.get("slots"):
        out["slotMessages"] = [{"fromMin": s.get("fromMin", 0), "text": slot_template(req, s, language)} for s in req["slots"]]
    return out


# ---------------------------------------------------------------- what the texts may name


def known_names(req) -> set:
    """Every road name in the layout and every element label: the only places a text may name."""
    names = {s.get("name") for s in _segments(req).values() if s.get("name")}
    names |= {e.get("label") for e in (req.get("layout") or {}).get("elements", []) if e.get("label")}
    plan = req.get("trafficPlan") or {}
    names |= {d.get("label") for d in plan.get("diversions", []) if d.get("label")}
    if plan.get("remoteParking"):
        names.add(plan["remoteParking"].get("label"))
    names.add((req.get("scenario") or {}).get("name"))
    return {n for n in names if n}


def invented_roads(text: str, req) -> set:
    """Road-like names in the text ('Station Road') that are not in the layout."""
    known = [n.lower() for n in known_names(req)]
    out = set()
    for m in ROAD_PHRASE.finditer(text):
        phrase = m.group(1).lower()
        if not any(phrase.endswith(k) or k.endswith(phrase) for k in known):
            out.add(m.group(1))
    return out


def allowed_traffic_numbers(req) -> set:
    """Numbers the texts may use: from the scenario, slots, traffic plan numbers, labels and road names,
    and every clock time worked out from them (24-hour and 12-hour)."""
    allowed = set()

    def add(v):
        if isinstance(v, bool):
            return
        if isinstance(v, (int, float)) and math.isfinite(v):
            allowed.update({float(v), float(round(v)), float(round(v, 1)), float(math.floor(v)), float(math.ceil(v))})
        elif isinstance(v, str):
            allowed.update(numbers_in(v))

    scenario = req.get("scenario") or {}
    for v in scenario.values():
        add(v)
    plan = req.get("trafficPlan") or {}
    for key in ("before", "after"):
        for v in (plan.get(key) or {}).values():
            add(v)
    for d in plan.get("diversions", []):
        add(d.get("label", ""))
    rp = plan.get("remoteParking") or {}
    add(rp.get("shuttleEveryMin"))
    add(rp.get("label", ""))
    for s in req.get("slots") or []:
        add(s.get("people"))
    for name in known_names(req):
        add(name)

    start = scenario.get("startClock")
    minutes = [scenario.get("arrivalStartMin", 0), scenario.get("arrivalEndMin", 0), scenario.get("durationMin", 0), max(0, scenario.get("arrivalStartMin", 0) - 30)]
    for s in req.get("slots") or []:
        minutes += [s.get("fromMin", 0), s.get("toMin", 0)]
    for m in minutes:
        hhmm = clock(start, m)
        allowed.update(numbers_in(hhmm))
        if ":" in hhmm:
            h = int(hhmm.split(":")[0])
            allowed.add(float(h % 12 or 12))
    return allowed


# ---------------------------------------------------------------- model prompt and checks


def traffic_section(req) -> str:
    """The traffic plan and slots as text for the model, with road names and clock times worked out."""
    t = TEXT["en"]
    scenario = req.get("scenario") or {}
    start = scenario.get("startClock")
    lines = []
    plan = req.get("trafficPlan")
    if plan:
        named = lambda ids: _named(req, ids, t) or "only unnamed lanes (say 'the stretches marked on the map')"
        t0, t1 = window(req)
        lines.append(f"Advisory time window: {t0} to {t1}.")
        if plan.get("closedSegments"):
            lines.append(f"Closed to vehicles (a walking zone): {named(plan['closedSegments'])}.")
        for w in plan.get("oneWay", [])[:3]:
            lines.append(f"One-way: {named([w.get('segmentId')])}.")
        for d in plan.get("diversions", []):
            lines.append(f"Diversion, {d.get('label', '')}: via {named(d.get('via', []))}.")
        if plan.get("noParking"):
            lines.append(f"No roadside parking on: {named(plan['noParking'])}.")
        rp = plan.get("remoteParking")
        if rp:
            on = _named(req, remote_roads(req), t)
            lines.append(f"Remote parking: {rp.get('label', '')}{' on ' + on if on else ''}, where the main road enters the area; shuttle to the venue every {rp.get('shuttleEveryMin')} minutes.")
        if plan.get("emergencyRoute"):
            lines.append(f"Ambulance route to keep clear: {named(plan['emergencyRoute'])}.")
    slots = req.get("slots") or []
    if slots:
        lines.append("Arrival slots (one message each):")
        for s in slots:
            lot = f", park in {_label(req, s['lotId'], 'the parking')}" if s.get("lotId") else ""
            lines.append(f"- fromMin {s.get('fromMin')}: {clock(start, s.get('fromMin', 0))} to {clock(start, s.get('toMin', 0))}, {s.get('people')} people, enter by {_label(req, s.get('gateId'), 'the gate')}{lot}")
    return "\n".join(lines)


def extra_keys(req) -> str:
    keys = []
    if req.get("trafficPlan"):
        keys.append(
            '"trafficAdvisory": a traffic advisory in the style police publish, at most 900 characters: the time window; '
            "which roads are closed to vehicles; where traffic goes instead; where to park and how often the shuttle runs; "
            "that the ambulance route must stay clear; one line for people on foot."
        )
    if req.get("slots"):
        keys.append(
            '"slotMessages": [{"fromMin": 0, "text": "..."}] with one entry for every arrival slot, at most 300 characters each: '
            "the time window as clock times, the gate, the parking if any, and one line on why (so nobody waits at the gate)."
        )
    return (
        "Also add these keys to the same JSON object:\n"
        + "\n".join(keys)
        + "\nCopy road, gate and parking names exactly as given above, in Latin letters, even when writing in Hindi. "
        "Never name a road that is not listed. Use only the numbers and clock times given above."
    )


def _in_language(text: str, language: str, share: float) -> bool:
    letters = [ch for ch in text if ch.isalpha()]
    if not letters:
        return False
    if language == "hi":
        return sum(1 for ch in letters if "ऀ" <= ch <= "ॿ") / len(letters) >= share
    return sum(1 for ch in letters if ch.isascii()) / len(letters) >= 0.8


def check_traffic_texts(data: dict, req, language: str):
    """Keeps each of the model's texts that passes its checks; the template fills the rest.
    Returns (texts, list of the fields that came from the template)."""
    template = template_traffic_texts(req, language)
    allowed = allowed_traffic_numbers(req)
    lang = _lang(language)
    out, replaced = {}, []

    def ok(v, limit):
        return isinstance(v, str) and v.strip() and len(v) <= limit and not invented(v, allowed) and not invented_roads(v, req) and _in_language(v, lang, 0.3)

    if req.get("trafficPlan"):
        v = data.get("trafficAdvisory")
        if ok(v, ADVISORY_MAX) and (not req["trafficPlan"].get("emergencyRoute") or AMBULANCE[lang].search(v)):
            out["trafficAdvisory"] = v.strip()
        else:
            out["trafficAdvisory"] = template["trafficAdvisory"]
            replaced.append("trafficAdvisory")

    if req.get("slots"):
        start = (req.get("scenario") or {}).get("startClock")
        got = {}
        items = data.get("slotMessages")
        for it in items if isinstance(items, list) else []:
            if not isinstance(it, dict):
                continue
            slot = next((s for s in req["slots"] if s.get("fromMin") == it.get("fromMin")), None)
            text = it.get("text")
            # The message must give its own slot's start time, or guests come at the wrong time.
            if slot and ok(text, SLOT_MESSAGE_MAX) and any(f in text.translate(DIGITS) for f in clock_forms(start, slot.get("fromMin", 0))):
                got[slot.get("fromMin")] = text.strip()
        if len(got) < len(req["slots"]):
            replaced.append("slotMessages")
        out["slotMessages"] = [
            {"fromMin": s.get("fromMin", 0), "text": got.get(s.get("fromMin"), tpl["text"])}
            for s, tpl in zip(req["slots"], template["slotMessages"])
        ]
    return out, replaced
