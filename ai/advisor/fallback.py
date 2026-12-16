"""Template safety plan built only from the simulator's numbers (task C03).

Used when the model is down, slow, or answers with something we cannot use.
English and Hindi; other languages get the English plan, marked language "en".
"""

from .contracts import DENSITY_AMBER, DENSITY_CRITICAL, DENSITY_DANGER, AdviseRequest, SafetyPlan, centre, num, where

MAX_CHANGES = 5
MAX_SPOTS = 6
JAM_WORTH_FIXING_M = 200

TEXT = {
    "en": {
        "bands": ["comfortable", "crowded", "crush risk", "very dangerous"],
        "peak": "Peak crowd density reaches {pd} people/m² ({band}) near {at}, {t} min after the start.",
        "danger": " Some area stays at crush-risk level ({danger} people/m² or more) for {m} min.",
        "jam": " Cars queue for up to {jam} m and wait {delay} min on average.",
        "fixed": ' The tested change, "{desc}", brings the peak down to {pd2} people/m².',
        "fix_change": "{desc} (tested in the simulator: peak density {pd} to {pd2} people/m²).",
        "split": "Use separate gates for entry and exit, so the two streams of people do not meet.",
        "batches": "When the area near {at} fills up, let people in through the gate in batches.",
        "dropoff": "Move the car drop-off away from the gate, so cars do not stop where people walk.",
        "parking": "Send cars straight to {label} and keep the road at the gate clear.",
        "exits": "Keep every exit open, and keep stalls and vehicles away from it.",
        "spot_peak": "Busiest spot: keep people moving and hold new arrivals when it fills up.",
        "spot_gate": "At {label}: keep people moving in one direction.",
        "spot_dropoff": "Drop-off: keep cars moving, no waiting.",
        "ann_calm": "There is time for everyone. Please walk slowly and do not push.",
        "ann_move": "After the gate, please keep moving. Do not stop at the entrance.",
        "ann_family": "Please hold children by the hand and keep elderly people with you.",
        "ann_exit": "Please leave by the exit that volunteers show you.",
        "ann_parking": "Drivers, please park at {label}, not at the gate.",
    },
    "hi": {
        "bands": ["आरामदायक", "भीड़भाड़", "दबने का खतरा", "बहुत खतरनाक"],
        "peak": "सबसे ज़्यादा भीड़ {at} के पास {pd} लोग/m² तक पहुँचती है ({band}), शुरुआत के {t} मिनट बाद।",
        "danger": " किसी जगह पर {m} मिनट तक दबने के खतरे का स्तर ({danger} लोग/m² या अधिक) रहता है।",
        "jam": " गाड़ियों की कतार {jam} मीटर तक लगती है और औसतन {delay} मिनट की देरी होती है।",
        "fixed": ' जाँचे गए बदलाव "{desc}" से सबसे ज़्यादा भीड़ घटकर {pd2} लोग/m² रह जाती है।',
        "fix_change": "{desc} (सिमुलेशन में जाँचा गया: भीड़ {pd} से घटकर {pd2} लोग/m²)।",
        "split": "आने और जाने के लिए अलग-अलग द्वार रखें, ताकि लोगों की दोनों धाराएँ आपस में न टकराएँ।",
        "batches": "जब {at} के पास जगह भर जाए, तो लोगों को द्वार से टोलियों में अंदर आने दें।",
        "dropoff": "गाड़ियों का ड्रॉप-ऑफ़ द्वार से दूर ले जाएँ, ताकि गाड़ियाँ वहाँ न रुकें जहाँ लोग चलते हैं।",
        "parking": "गाड़ियों को सीधे {label} भेजें और द्वार वाली सड़क खाली रखें।",
        "exits": "हर निकास खुला रखें, और उसके आगे दुकानें या गाड़ियाँ न लगने दें।",
        "spot_peak": "सबसे भीड़ वाली जगह: लोगों को चलते रहने दें, और भर जाने पर नए लोगों को रोकें।",
        "spot_gate": "{label} पर: लोगों को एक ही दिशा में चलते रहने दें।",
        "spot_dropoff": "ड्रॉप-ऑफ़: गाड़ियाँ चलती रहें, कोई इंतज़ार नहीं।",
        "ann_calm": "सबके लिए पर्याप्त समय है। कृपया धीरे चलें और धक्का न दें।",
        "ann_move": "द्वार के बाद कृपया आगे बढ़ते रहें। प्रवेश पर न रुकें।",
        "ann_family": "कृपया बच्चों का हाथ पकड़े रखें और बुज़ुर्गों को अपने साथ रखें।",
        "ann_exit": "कृपया उसी निकास से बाहर जाएँ जो स्वयंसेवक बताएँ।",
        "ann_parking": "वाहन चालक कृपया {label} पर गाड़ी खड़ी करें, द्वार पर नहीं।",
    },
}


def _band(t, density) -> str:
    d = float(density or 0)
    i = 3 if d >= DENSITY_CRITICAL else 2 if d >= DENSITY_DANGER else 1 if d >= DENSITY_AMBER else 0
    return t["bands"][i]


def _label(e) -> str:
    return e.get("label") or e["id"]


def near(layout, p) -> str:
    """The label of the element nearest a point ("Sanctum (darshan)"), as the app's nearestLabel picks it;
    the point itself when nothing has a label."""
    best, best_d = "", float("inf")
    for e in layout.get("elements", []):
        if not e.get("label") or e.get("kind") in ("spawn", "wall") or str(e.get("id", "")).startswith(("mask-building-", "mask-outline-")):
            continue
        for q in e.get("points") or []:
            d = (q["x"] - p.get("x", 0)) ** 2 + (q["y"] - p.get("y", 0)) ** 2
            if d < best_d:
                best, best_d = e["label"], d
    return best or where(p)


def _language(req) -> str:
    language = req.get("language", "en")
    return language if language in TEXT else "en"


def template_changes(req: AdviseRequest, language: str = "en") -> list:
    """The changes the template plan suggests: the change tested in the simulator first, if there is one,
    then standard steps for what the run found. The model may only reword these (task C21)."""
    t = TEXT[language if language in TEXT else "en"]
    layout, scenario, before = req["layout"], req.get("scenario") or {}, req["before"]
    after, fix = req.get("after"), req.get("fix")
    elements = layout.get("elements", [])
    gates = [e for e in elements if e.get("kind") == "gate" and e.get("points")]
    dropoffs = [e for e in elements if e.get("kind") == "dropoff" and e.get("points")]
    parking = [e for e in elements if e.get("kind") == "parking" and e.get("points")]
    pd = float(before.get("peakDensity") or 0)
    at = before.get("peakDensityAt") or {"x": 0, "y": 0}
    jam = float(before.get("maxJamLengthM") or 0)
    cars = float(scenario.get("cars") or 0) + float(scenario.get("twoWheelers") or 0)

    changes = []
    if fix:
        if after:
            changes.append(t["fix_change"].format(desc=fix.get("description", ""), pd=num(pd), pd2=num(after.get("peakDensity"))))
        else:
            changes.append(fix.get("description", ""))
    # Splitting entry and exit needs a second gate; with one gate it is a new gate nobody tested (C21).
    if pd >= DENSITY_DANGER and len(gates) > 1 and any(g.get("role", "both") == "both" for g in gates):
        changes.append(t["split"])
    if pd >= DENSITY_AMBER:
        changes.append(t["batches"].format(at=near(layout, at)))
    if jam >= JAM_WORTH_FIXING_M and dropoffs:
        changes.append(t["dropoff"])
    if parking and cars > 0:
        changes.append(t["parking"].format(label=_label(parking[0])))
    changes.append(t["exits"])
    return [c for c in changes if c][:MAX_CHANGES]


def build_plan(req: AdviseRequest) -> SafetyPlan:
    language = _language(req)
    t = TEXT[language]

    layout, scenario, before = req["layout"], req.get("scenario") or {}, req["before"]
    after, fix = req.get("after"), req.get("fix")
    elements = layout.get("elements", [])
    gates = [e for e in elements if e.get("kind") == "gate" and e.get("points")]
    dropoffs = [e for e in elements if e.get("kind") == "dropoff" and e.get("points")]
    parking = [e for e in elements if e.get("kind") == "parking" and e.get("points")]

    pd = float(before.get("peakDensity") or 0)
    at = before.get("peakDensityAt") or {"x": 0, "y": 0}
    jam = float(before.get("maxJamLengthM") or 0)
    cars = float(scenario.get("cars") or 0) + float(scenario.get("twoWheelers") or 0)

    summary = t["peak"].format(pd=num(pd), band=_band(t, pd), at=near(layout, at), t=num((before.get("peakDensityAtSec") or 0) / 60))
    if float(before.get("minutesAboveDanger") or 0) > 0:
        summary += t["danger"].format(danger=DENSITY_DANGER, m=num(before["minutesAboveDanger"]))
    if jam > 0:
        summary += t["jam"].format(jam=num(jam), delay=num(before.get("avgCarDelayMin") or 0))
    if fix and after:
        summary += t["fixed"].format(desc=fix.get("description", ""), pd2=num(after.get("peakDensity")))

    spots = []
    if pd >= DENSITY_AMBER:
        spots.append({"p": {"x": at.get("x", 0), "y": at.get("y", 0)}, "note": t["spot_peak"]})
    for g in gates:
        spots.append({"p": centre(g["points"]), "note": t["spot_gate"].format(label=_label(g))})
    if cars > 0:
        for d in dropoffs:
            spots.append({"p": dict(d["points"][0]), "note": t["spot_dropoff"]})

    announcements = [t["ann_calm"], t["ann_move"], t["ann_family"]]
    if gates:
        announcements.append(t["ann_exit"])
    if parking and cars > 0:
        announcements.append(t["ann_parking"].format(label=_label(parking[0])))

    plan = {
        "language": language,
        "summary": summary,
        "changes": template_changes(req, language),
        "volunteerSpots": spots[:MAX_SPOTS],
        "announcements": announcements,
        "model": "fallback",
    }
    if req.get("eventPlan"):
        from .event_texts import template_texts

        plan.update(template_texts(req, language))
    if req.get("trafficPlan") or req.get("slots"):
        from .traffic_texts import template_traffic_texts

        plan.update(template_traffic_texts(req, language))
    return plan
