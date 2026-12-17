"""Event plan texts (task C11): what organisers send and print, in English or Hindi.

From AdviseRequest.eventPlan:
  guestMessage     WhatsApp message for guests, at most 700 characters
  residentMessage  notice for residents, at most 500 characters
  signTexts        one per PlanSign id, at most 4 words (the arrow is printed, never written)
  postCards        one per PlanPost id, at most 2 short lines: duty and clock-time window

Every number in these texts must come from the event plan or the scenario (clock times are
worked out from scenario.startClock). The model's texts are checked with `check_texts`; any
field that fails is replaced by the template from `template_texts`, which uses only those numbers.
"""

import json
import math
import re

GUEST_MAX = 700
RESIDENT_MAX = 500
SIGN_MAX_WORDS = 4
CARD_MAX_LINES = 2

DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


# ---------------------------------------------------------------- clock times


def clock(start, at_min) -> str:
    """'19:00' + 20 min -> '19:20'. Without a start time: '+20 min'."""
    m = re.match(r"^(\d{1,2}):(\d{2})$", str(start or ""))
    if not m:
        return f"+{int(round(at_min))} min"
    total = (int(m.group(1)) * 60 + int(m.group(2)) + int(round(at_min))) % (24 * 60)
    return f"{total // 60:02d}:{total % 60:02d}"


# ---------------------------------------------------------------- numbers allowed in the texts


def numbers_in(text: str) -> set:
    """Every number in a text, as floats: '1,200' -> 1200, '19:20' -> 19 and 20, Devanagari digits too."""
    found = set()
    for token in re.findall(r"\d+(?:[.,:]\d+)*", text.translate(DEVANAGARI_DIGITS)):
        for part in token.split(":"):
            plain = part.replace(",", "")
            try:
                found.add(float(plain))
            except ValueError:
                for piece in re.findall(r"\d+", part):
                    found.add(float(piece))
    return found


def _rounded_limit(v: float) -> int:
    """As the app rounds a limit (roundLimit in src/sim/safeLimit.ts): nearest 10 under 1,000, else nearest 100."""
    step = 10 if v < 1000 else 100
    return int(math.floor(v / step + 0.5)) * step


def _fmt(n: int) -> str:
    return f"{n:,}"


def limit_text(plan) -> str:
    """The safe limit as the app shows it ("1,600 to 1,700", or "1,700"), never to the unit (task C21).
    Empty when the plan has no limit yet. Mirrors limitText in src/app/eventPlanView.ts."""
    r = plan.get("safeLimitRange")
    if isinstance(r, dict) and all(isinstance(r.get(k), (int, float)) and not isinstance(r.get(k), bool) for k in ("low", "high")):
        low, high = _rounded_limit(r["low"]), _rounded_limit(r["high"])
        return _fmt(low) if low == high else f"{_fmt(low)} to {_fmt(high)}"
    v = plan.get("safeLimit")
    if isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v):
        return _fmt(_rounded_limit(v))
    return ""


def allowed_numbers(req) -> set:
    """Numbers the texts may use: every number in the event plan, scenario and layout labels, rounded too, and every clock time.
    The safe limit only as the app shows it (rounded), never the search's own figure (task C21)."""
    plan, scenario = req["eventPlan"], req.get("scenario") or {}
    allowed = numbers_in(limit_text(plan))

    def walk(v):
        if isinstance(v, bool):
            return
        if isinstance(v, (int, float)) and math.isfinite(v):
            allowed.update({float(v), float(round(v)), float(round(v, 1)), float(math.floor(v)), float(math.ceil(v))})
        elif isinstance(v, str):
            allowed.update(numbers_in(v))
        elif isinstance(v, dict):
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)

    walk({k: v for k, v in plan.items() if k != "safeLimit"})
    walk(scenario)
    for e in (req.get("layout") or {}).get("elements", []):
        walk(e.get("label", ""))
    start = scenario.get("startClock")
    minutes = [scenario.get("arrivalStartMin", 0), scenario.get("arrivalEndMin", 0), scenario.get("durationMin", 0)]
    minutes += [t.get("atMin", 0) for t in plan.get("timeline", [])] + [t["untilMin"] for t in plan.get("timeline", []) if "untilMin" in t]
    minutes += [p["fullAtMin"] for p in plan.get("parking", []) if p.get("fullAtMin") is not None]
    for m in minutes:
        allowed.update(numbers_in(clock(start, m)))
    return allowed


def invented(text: str, allowed: set) -> set:
    return {n for n in numbers_in(text) if n not in allowed}


# ---------------------------------------------------------------- templates

TEXT = {
    "en": {
        "guest_start": "{event} at {venue}, from {start}.",
        "guest_gate": " Please come in by the {gate}.",
        "guest_walk_gate": " On foot from the bus stop? Use the {gate}.",
        "guest_lots": " Cars: park in {lots}.",
        "guest_full": " {lot} is usually full by {time}.",
        "guest_overflow": " About {n} cars will not find a space inside, so please share a ride or come on a two-wheeler.",
        "guest_two_wheelers": " Two-wheelers: park in {lot}.",
        "guest_safety": " Please keep children with you and follow the volunteers.",
        "res_start": "Dear residents: {event} starts at {start}.",
        "res_roads": " Please keep the {roads} clear for guest cars from {t0} to {t1}.",
        "res_no_parking": " Please do not park near the {places}.",
        "dropoff": "drop-off",
        "res_busy": " Inside roads are busiest from {t0} to {t1}.",
        "res_lots": " Guest cars will use {lots}.",
        "and": " and ",
        "then": ", then ",
        "card_time": "{t0} to {t1}",
        "sign": {"parking": "{label}", "exit": "Exit", "drop-off": "Drop-off", "no-parking": "No parking", "event": "{label}"},
    },
    "hi": {
        "guest_start": "{event}, {venue} में, {start} से।",
        "guest_gate": " कृपया {gate} से अंदर आएँ।",
        "guest_walk_gate": " बस स्टॉप से पैदल आ रहे हैं? {gate} का उपयोग करें।",
        "guest_lots": " गाड़ियाँ: {lots} में पार्क करें।",
        "guest_full": " {lot} आमतौर पर {time} तक भर जाती है।",
        "guest_overflow": " लगभग {n} गाड़ियों को अंदर जगह नहीं मिलेगी, इसलिए कृपया साथ मिलकर एक गाड़ी में या दोपहिया पर आएँ।",
        "guest_two_wheelers": " दोपहिया: {lot} में पार्क करें।",
        "guest_safety": " कृपया बच्चों को साथ रखें और स्वयंसेवकों की बात मानें।",
        "res_start": "प्रिय निवासियों: {event} {start} पर शुरू होगा।",
        "res_roads": " कृपया {t0} से {t1} तक {roads} मेहमानों की गाड़ियों के लिए खाली रखें।",
        "res_no_parking": " कृपया {places} के पास गाड़ी न खड़ी करें।",
        "dropoff": "ड्रॉप-ऑफ़",
        "res_busy": " अंदर की सड़कें {t0} से {t1} तक सबसे व्यस्त रहेंगी।",
        "res_lots": " मेहमानों की गाड़ियाँ {lots} में खड़ी होंगी।",
        "and": " और ",
        "then": ", फिर ",
        "card_time": "{t0} से {t1}",
        "sign": {"parking": "पार्किंग {suffix}", "exit": "निकास", "drop-off": "ड्रॉप-ऑफ़", "no-parking": "नो पार्किंग", "event": "कार्यक्रम स्थल"},
    },
}


def _words(text: str, n: int) -> str:
    return " ".join(text.split()[:n])


def _clip(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    cut = text[:limit]
    end = max(cut.rfind("."), cut.rfind("।"))
    return cut[: end + 1] if end > limit // 2 else cut.rstrip()


def template_texts(req, language: str) -> dict:
    t = TEXT["hi" if language == "hi" else "en"]
    plan, scenario, layout = req["eventPlan"], req.get("scenario") or {}, req.get("layout") or {}
    start = scenario.get("startClock")
    elements = layout.get("elements", [])
    gates = [e for e in elements if e.get("kind") == "gate"]
    car_gate = next((g for g in gates if "foot" not in (g.get("label") or "").lower()), gates[0] if gates else None)
    walk_gate = next((g for g in gates if g is not car_gate and "foot" in (g.get("label") or "").lower()), None)
    lots = sorted(plan.get("parking", []), key=lambda p: p.get("fillOrder", 0))
    label = lambda e: (e.get("label") or e.get("id") or "").replace(" (on foot)", "")
    arrive0, arrive1 = clock(start, scenario.get("arrivalStartMin", 0)), clock(start, scenario.get("arrivalEndMin", 0))

    guest = t["guest_start"].format(event=scenario.get("name", ""), venue=layout.get("name", "").replace(" (made-up)", ""), start=clock(start, scenario.get("arrivalStartMin", 0)))
    if car_gate:
        guest += t["guest_gate"].format(gate=label(car_gate))
    if walk_gate:
        guest += t["guest_walk_gate"].format(gate=label(walk_gate))
    if lots:
        guest += t["guest_lots"].format(lots=t["then"].join(f"{p['label']} ({p['capacity']})" for p in lots))
        first_full = next((p for p in lots if p.get("fullAtMin") is not None), None)
        if first_full:
            guest += t["guest_full"].format(lot=first_full["label"], time=clock(start, first_full["fullAtMin"]))
    if plan.get("overflowCars", 0) > 0:
        guest += t["guest_overflow"].format(n=plan["overflowCars"])
    if lots and scenario.get("twoWheelers", 0) > 0:
        guest += t["guest_two_wheelers"].format(lot=lots[-1]["label"])
    guest += t["guest_safety"]

    service = sorted({s.get("name") or s["id"] for s in layout.get("roads", {}).get("segments", []) if s.get("kind") == "service"})
    resident = t["res_start"].format(event=scenario.get("name", ""), start=clock(start, scenario.get("arrivalStartMin", 0)))
    if service:
        resident += t["res_roads"].format(roads=t["and"].join(service), t0=arrive0, t1=arrive1)
    places = [label(g) for g in gates[:1]] + ([t["dropoff"]] if any(e.get("kind") == "dropoff" for e in elements) else [])
    if places:
        resident += t["res_no_parking"].format(places=t["and"].join(places))
    resident += t["res_busy"].format(t0=arrive0, t1=arrive1)
    if lots:
        resident += t["res_lots"].format(lots=t["and"].join(p["label"] for p in lots))

    signs = []
    for s in plan.get("signs", []):
        fmt = t["sign"].get(s.get("kind"), "{label}")
        suffix = (s.get("label") or "").split(" ")[-1] if s.get("kind") == "parking" else ""
        signs.append({"id": s["id"], "text": _words(fmt.format(label=s.get("label", ""), suffix=suffix).strip(), SIGN_MAX_WORDS)})

    cards = []
    window = t["card_time"].format(t0=arrive0, t1=clock(start, max(scenario.get("arrivalEndMin", 0), _cleared(plan))))
    for p in plan.get("posts", []):
        cards.append({"id": p["id"], "text": f"{p.get('duty', '')}\n{window}"})

    return {
        "guestMessage": _clip(guest, GUEST_MAX),
        "residentMessage": _clip(resident, RESIDENT_MAX),
        "signTexts": signs,
        "postCards": cards,
    }


def _cleared(plan) -> float:
    """Minute the timeline says everyone is in, or 0."""
    return max([t.get("untilMin", t.get("atMin", 0)) for t in plan.get("timeline", [])] or [0])


# ---------------------------------------------------------------- model prompt and checks


def plan_section(req) -> str:
    """The event plan as text for the model, with clock times worked out."""
    plan, scenario = req["eventPlan"], req.get("scenario") or {}
    start = scenario.get("startClock")
    limit = limit_text(plan)
    same = "leaving at once" if scenario.get("mode") == "exit-all" else "if most of them arrive close together"
    lines = [
        f"Verdict: {plan.get('verdict')}. People expected: {plan.get('expectedPeople')}.",
        f"Safe limit, as the app shows it: about {limit} people {same}. Give this number, never a more exact one, and say the words around it in the language you are writing in."
        if limit
        else "Safe limit: not checked yet. Do not give one.",
        f"Start time: {start or 'not set'}. Guests arrive from {clock(start, scenario.get('arrivalStartMin', 0))} to {clock(start, scenario.get('arrivalEndMin', 0))}.",
    ]
    for key in ("limitBecause", "crowdNote"):
        if isinstance(plan.get(key), str) and plan[key].strip():
            lines.append(("What sets the limit: " if key == "limitBecause" else "The crowd: ") + plan[key].strip())
    lines.append("Parking, in the order cars are sent:")
    for p in sorted(plan.get("parking", []), key=lambda p: p.get("fillOrder", 0)):
        full = f", full at {clock(start, p['fullAtMin'])}" if p.get("fullAtMin") is not None else ", never full"
        lines.append(f"- {p['label']}: {p['capacity']} spaces, {p['carsParked']} cars parked{full}")
    lines.append(f"Cars that find no space: {plan.get('overflowCars', 0)}.")
    lines.append("Banners (give each a text of at most 4 words; the arrow is printed separately, never write it):")
    for s in plan.get("signs", []):
        lines.append(f"- {s['id']}: {s['kind']} banner for people {'driving' if s.get('audience') == 'drive' else 'walking'}, says where to go: {s['label']}")
    lines.append("Volunteer posts (give each a card of at most 2 lines: the duty, then the time window as clock times):")
    for p in plan.get("posts", []):
        lines.append(f"- {p['id']}: {p['people']} people. {p['duty']}")
    lines.append("Timeline:")
    for item in plan.get("timeline", []):
        until = f" to {clock(start, item['untilMin'])}" if item.get("untilMin") is not None else ""
        lines.append(f"- {clock(start, item['atMin'])}{until}: {item['text']}")
    return "\n".join(lines)


EXTRA_KEYS = """Also add these keys to the same JSON object:
"guestMessage": a WhatsApp message for guests, at most 700 characters: the event and start time, which gate to use, where to park and what to do when the lots are full, two-wheelers, and one safety line.
"residentMessage": a notice for residents, at most 500 characters: which roads to keep clear, where not to park, and when the inside roads get busy.
"signTexts": [{"id": "S1", "text": "..."}] with one entry for every banner id, at most 4 words each, no arrows.
"postCards": [{"id": "V1", "text": "line 1\\nline 2"}] with one entry for every volunteer post id, at most 2 lines: the duty, then the time window.
Use only the numbers and clock times given above."""


def check_texts(data: dict, req, language: str):
    """Keeps each of the model's four texts that passes its checks; the template fills the rest.
    Returns (texts, list of the fields that came from the template)."""
    template = template_texts(req, language)
    allowed = allowed_numbers(req)
    plan = req["eventPlan"]
    out, replaced = {}, []

    def in_language(v, share):
        letters = [ch for ch in v if ch.isalpha()]
        if not letters:
            return False
        if language == "hi":
            return sum(1 for ch in letters if "\u0900" <= ch <= "\u097f") / len(letters) >= share
        return sum(1 for ch in letters if ch.isascii()) / len(letters) >= 0.8

    def ok_text(v, limit):
        return isinstance(v, str) and v.strip() and len(v) <= limit and not invented(v, allowed) and in_language(v, 0.4)

    for key, limit in (("guestMessage", GUEST_MAX), ("residentMessage", RESIDENT_MAX)):
        v = data.get(key)
        if ok_text(v, limit):
            out[key] = v.strip()
        else:
            out[key] = template[key]
            replaced.append(key)

    def by_id(items, key, ids, check):
        got = {}
        if isinstance(items, list):
            for it in items:
                if isinstance(it, dict) and it.get("id") in ids and check(it.get("text")):
                    got[it["id"]] = it["text"].strip()
        tpl = {it["id"]: it["text"] for it in template[key]}
        if len(got) < len(ids):
            replaced.append(key)
        return [{"id": i, "text": got.get(i, tpl[i])} for i in ids]

    sign_ids = [s["id"] for s in plan.get("signs", [])]
    post_ids = [p["id"] for p in plan.get("posts", [])]
    arrows = re.compile(r"[←→↑↓⬅➡⬆⬇]|->|<-")
    out["signTexts"] = by_id(
        data.get("signTexts"), "signTexts", sign_ids,
        lambda v: isinstance(v, str) and v.strip() and len(v.split()) <= SIGN_MAX_WORDS and not arrows.search(v) and not invented(v, allowed) and in_language(v, 0.3),
    )
    out["postCards"] = by_id(
        data.get("postCards"), "postCards", post_ids,
        lambda v: isinstance(v, str) and v.strip() and len(v.strip().split("\n")) <= CARD_MAX_LINES and not invented(v, allowed) and in_language(v, 0.3),
    )
    return out, replaced


def dumps(texts) -> str:
    return json.dumps(texts, ensure_ascii=False)
