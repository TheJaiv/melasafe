"""Builds the safety plan prompt from an AdviseRequest (task C03).

The model gets the layout summary, the scenario, the simulator's numbers and
the tested fix. It must not invent numbers: the simulator found the risks, the
model only explains them and turns them into a plan. It may only suggest the
changes listed for it (the tested fix and the template's standard steps), and
it sees the safe limit only as the app shows it (task C21).
"""

from typing import Tuple

from .contracts import (
    DENSITY_AMBER,
    DENSITY_CRITICAL,
    DENSITY_DANGER,
    LANGUAGE_NAMES,
    AdviseRequest,
    centre,
    num,
    where,
)
from .fallback import template_changes

MAX_ROAD_GROUPS = 12
MAX_IDS_PER_GROUP = 6


def band(density) -> str:
    d = float(density or 0)
    if d >= DENSITY_CRITICAL:
        return "dark red: very dangerous"
    if d >= DENSITY_DANGER:
        return "red: crush risk"
    if d >= DENSITY_AMBER:
        return "amber: crowded, flow slows"
    return "green: comfortable"


def _name(e) -> str:
    return f'{e["id"]} "{e["label"]}"' if e.get("label") else e["id"]


MAP_SHAPES = ("mask-building-", "mask-outline-")


def _from_map(e) -> bool:
    """Buildings baked from the map tiles and a place's outline walls (B30, B36, B37): not places an organiser names."""
    return str(e.get("id", "")).startswith(MAP_SHAPES)


def layout_summary(layout) -> str:
    elements = layout.get("elements", [])
    by_kind = {}
    for e in elements:
        if not _from_map(e):
            by_kind.setdefault(e.get("kind"), []).append(e)
    from_map = sum(1 for e in elements if _from_map(e))

    area = layout.get("walkArea") or {}
    lo, hi = area.get("min") or {}, area.get("max") or {}
    lines = [f'Venue: {layout.get("name", "unnamed")}.']
    if lo and hi:
        lines.append(f'Walk area {num(hi["x"] - lo["x"])} x {num(hi["y"] - lo["y"])} m.')
    lines.append("Positions are metres from the venue centre: x grows east, y grows north.")

    roles = {"entry": "entry only", "exit": "exit only", "both": "entry and exit"}
    if by_kind.get("gate"):
        lines.append("Gates:")
        for g in by_kind["gate"]:
            width = f'{num(g["width"])} m wide' if g.get("width") else "width not set"
            lines.append(f'- {_name(g)}: {roles.get(g.get("role", "both"), "entry and exit")}, {width}, at {where(centre(g["points"]))}')
    else:
        lines.append("Gates: none drawn.")

    for kind, title in [("target", "Places visitors want to reach"), ("stall", "Stalls and counters")]:
        if by_kind.get(kind):
            lines.append(f"{title}:")
            for e in by_kind[kind]:
                rate = f", lets in {num(e['throughputPerMin'])} people a minute (the rest queue at its entrance)" if e.get("throughputPerMin") else ""
                lines.append(f"- {_name(e)}: centre {where(centre(e['points']))}{rate}")

    walls, barriers = len(by_kind.get("wall", [])), len(by_kind.get("barrier", []))
    lines.append(f"Walls: {walls} line(s). Barriers: {barriers}." + (f" Buildings and outlines from the map: {from_map}." if from_map else ""))

    if by_kind.get("spawn"):
        lines.append("Where walkers arrive:")
        for e in by_kind["spawn"]:
            lines.append(f"- {_name(e)} at {where(e['points'][0] if e['points'] else None)}")

    segments = {s["id"]: s for s in (layout.get("roads") or {}).get("segments", [])}
    if by_kind.get("dropoff"):
        lines.append("Car drop-off points:")
        for e in by_kind["dropoff"]:
            road = segments.get(e.get("roadId", ""))
            on = f' on road {road["id"]}' + (f' ({road["name"]})' if road.get("name") else "") if road else ""
            lines.append(f"- {_name(e)} at {where(e['points'][0] if e['points'] else None)}{on}")

    if by_kind.get("parking"):
        lines.append("Parking:")
        for e in by_kind["parking"]:
            cap = f'{num(e["capacity"])} cars' if e.get("capacity") else "capacity not set"
            lines.append(f"- {_name(e)}: {cap}, centre {where(centre(e['points']))}")

    groups = {}
    for s in segments.values():
        key = (s.get("name") or "", s.get("kind", "other"), s.get("lanes", 1), bool(s.get("oneway")))
        groups.setdefault(key, []).append(s["id"])
    if groups:
        lines.append("Roads:")
        for (name, kind, lanes, oneway), ids in list(groups.items())[:MAX_ROAD_GROUPS]:
            shown = ", ".join(ids[:MAX_IDS_PER_GROUP]) + (f" and {len(ids) - MAX_IDS_PER_GROUP} more" if len(ids) > MAX_IDS_PER_GROUP else "")
            label = f"{name} ({kind}" if name else f"unnamed road ({kind}"
            lines.append(f"- {label}, {lanes} lane(s), {'one-way' if oneway else 'two-way'}): {shown}")
        if len(groups) > MAX_ROAD_GROUPS:
            lines.append(f"- and {len(groups) - MAX_ROAD_GROUPS} more road groups")
    return "\n".join(lines)


def scenario_summary(s) -> str:
    modes = {"normal": "normal day", "rush": "rush (festival peak)", "exit-all": "everyone leaves at once"}
    return (
        f'Scenario "{s.get("name", "")}": {modes.get(s.get("mode"), s.get("mode"))}. '
        f'{num(s.get("walkers", 0))} visitors on foot, {num(s.get("cars", 0))} cars '
        f'({num(s.get("peoplePerCar", 0))} people each, {num(round(100 * s.get("dropoffShare", 0.6)))}% drop people off and leave, the rest park), {num(s.get("twoWheelers", 0))} two-wheelers. '
        f'Arrivals from minute {num(s.get("arrivalStartMin", 0))} to {num(s.get("arrivalEndMin", 0))}; '
        f'the run lasts {num(s.get("durationMin", 0))} minutes.'
    )


def metrics_summary(m) -> str:
    return "\n".join(
        [
            f'- Peak crowd density: {num(m.get("peakDensity"))} people/m² ({band(m.get("peakDensity"))}) '
            f'at {where(m.get("peakDensityAt"))}, {num((m.get("peakDensityAtSec") or 0) / 60)} min after the start',
            f'- Minutes with any area at {DENSITY_DANGER} people/m² or more: {num(m.get("minutesAboveDanger"))}',
            f'- Longest queue of stopped cars: {num(m.get("maxJamLengthM"))} m; average car delay: {num(m.get("avgCarDelayMin"))} min',
            f'- Time until everyone reached where they were going: {num(m.get("timeToClearMin"))} min',
        ]
    )


INSTRUCTIONS = """You write crowd safety plans for organisers of Indian temple festivals and melas.
A crowd simulator has already tested the event. You explain its results and turn them into a plan.

Density bands (people per square metre): below {amber} comfortable; {amber} to {danger} crowded; {danger} or more crush risk; {critical} or more very dangerous.

Reply with JSON only, no markdown and no other text, with exactly these keys:
{{"summary": "...", "changes": ["..."], "volunteerSpots": [{{"p": {{"x": 0, "y": 0}}, "note": "..."}}], "announcements": ["..."]}}
- summary: 2 or 3 sentences on the main risk and what to do about it. When the event plan gives a safe limit, say it in the summary, written exactly as given there.
- changes: up to 5 changes, taken only from CHANGES YOU MAY SUGGEST (and, when there is an event plan, its volunteer duties and timeline). Reword them for the organiser; keep the first one first, because it is the one the simulator tested. Name places by their label.
- volunteerSpots: 3 to 6 places to post volunteers. Use positions from the layout or the peak density point, in metres, and say what the volunteer does there.
- announcements: 3 to 5 short loudspeaker announcements for visitors.

Rules:
- Use only the numbers given. Never make up densities, counts, distances, times or limits, and never make a given number more exact. A text with a number that is not given is thrown away.
- Never suggest a change that is not on the list, such as a new gate, a one-way system or more barriers: the simulator has not checked it.
- Calm, plain words that a volunteer can follow. No alarm, no blame.
- Name places by their label ("Main gate"), not their id ("gate-main").
- Write summary, changes, notes and announcements in {language}. Keep numbers as digits. Write every other word, units included, in {language} too; keep only place names as given."""


def build_prompt(req: AdviseRequest) -> Tuple[str, str]:
    """Returns (instructions, input) for the Responses API."""
    language = LANGUAGE_NAMES.get(req.get("language", "en"), "English")
    instructions = INSTRUCTIONS.format(amber=DENSITY_AMBER, danger=DENSITY_DANGER, critical=DENSITY_CRITICAL, language=language)

    parts = [
        "LAYOUT",
        layout_summary(req["layout"]),
        "",
        "SCENARIO",
        scenario_summary(req["scenario"]),
        "",
        "SIMULATION RESULTS (current layout)",
        metrics_summary(req["before"]),
    ]
    fix = req.get("fix")
    if fix:
        parts += ["", "CHANGE TESTED IN THE SIMULATOR", f'{fix.get("description", "")} ({fix.get("kind")} on {fix.get("targetId")})']
        if req.get("after"):
            parts += ["Results with this change:", metrics_summary(req["after"])]
    else:
        parts += ["", "No change was tested in the simulator for this run."]
    parts += ["", "CHANGES YOU MAY SUGGEST (only these)", *(f"- {c}" for c in template_changes(req))]
    if req.get("eventPlan"):
        from .event_texts import EXTRA_KEYS, plan_section

        parts += ["", "EVENT PLAN (from the simulator)", plan_section(req), "", EXTRA_KEYS]
    if req.get("trafficPlan") or req.get("slots"):
        from .traffic_texts import extra_keys, traffic_section

        parts += ["", "TRAFFIC PLAN AND ARRIVAL SLOTS", traffic_section(req), "", extra_keys(req)]
    parts += ["", f"Write the safety plan in {language}."]
    return instructions, "\n".join(parts)
