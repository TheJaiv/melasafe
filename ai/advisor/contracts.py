"""Python mirrors of the contracts in src/shared/types.ts (only what the advisor reads).

Keep these in step with types.ts. Fields marked NotRequired are optional there.
"""

from typing import Dict, List, Literal, NotRequired, TypedDict, Union

Language = Literal["en", "hi", "mr", "gu", "ta", "bn"]
LANGUAGES = ("en", "hi", "mr", "gu", "ta", "bn")
LANGUAGE_NAMES = {
    "en": "English",
    "hi": "Hindi (Devanagari script)",
    "mr": "Marathi (Devanagari script)",
    "gu": "Gujarati (Gujarati script)",
    "ta": "Tamil (Tamil script)",
    "bn": "Bengali (Bengali script)",
}

# Density bands, people per square metre (DENSITY_* in types.ts).
DENSITY_AMBER = 3
DENSITY_DANGER = 5
DENSITY_CRITICAL = 7


class Vec2(TypedDict):
    x: float
    y: float


class Box(TypedDict):
    min: Vec2
    max: Vec2


class LayoutElement(TypedDict):
    id: str
    kind: str  # gate, wall, barrier, stall, parking, dropoff, spawn, target
    points: List[Vec2]
    width: NotRequired[float]
    role: NotRequired[str]  # entry, exit, both
    capacity: NotRequired[int]
    roadId: NotRequired[str]
    label: NotRequired[str]


class RoadSegment(TypedDict):
    id: str
    lanes: int
    oneway: bool
    kind: str
    name: NotRequired[str]


class RoadNetwork(TypedDict):
    nodes: list
    segments: List[RoadSegment]


class Layout(TypedDict):
    name: str
    walkArea: Box
    elements: List[LayoutElement]
    roads: RoadNetwork


class Scenario(TypedDict):
    name: str
    mode: str
    walkers: int
    cars: int
    twoWheelers: int
    peoplePerCar: float
    arrivalStartMin: float
    arrivalEndMin: float
    durationMin: float
    seed: int


class Metrics(TypedDict):
    peakDensity: float
    peakDensityAt: Vec2
    peakDensityAtSec: float
    minutesAboveDanger: float
    maxJamLengthM: float
    avgCarDelayMin: float
    timeToClearMin: float


class Fix(TypedDict):
    kind: str
    targetId: str
    params: Dict[str, Union[float, str]]
    description: str


class AdviseRequest(TypedDict):
    layout: Layout
    scenario: Scenario
    before: Metrics
    after: NotRequired[Metrics]
    fix: NotRequired[Fix]
    language: Language
    eventPlan: NotRequired[dict]  # EventPlan (task C11)
    trafficPlan: NotRequired[dict]  # TrafficPlan (task C15)
    slots: NotRequired[List[dict]]  # ArrivalSlot[] (task C15)


class VolunteerSpot(TypedDict):
    p: Vec2
    note: str


class SafetyPlan(TypedDict):
    language: Language
    summary: str
    changes: List[str]
    volunteerSpots: List[VolunteerSpot]
    announcements: List[str]
    model: str
    trafficAdvisory: NotRequired[str]  # task C15
    slotMessages: NotRequired[List[dict]]  # [{fromMin, text}], task C15


def num(v) -> str:
    """Format a number for people to read: 6, 3.8, 1,200."""
    try:
        f = float(v)
    except (TypeError, ValueError):
        return str(v)
    if abs(f) >= 1000:
        return f"{round(f):,}"
    r = round(f, 1)
    return str(int(r)) if r == int(r) else str(r)


def centre(points) -> Vec2:
    if not points:
        return {"x": 0, "y": 0}
    return {"x": sum(p["x"] for p in points) / len(points), "y": sum(p["y"] for p in points) / len(points)}


def where(p) -> str:
    if not p:
        return "(?)"
    return f"({num(p.get('x'))}, {num(p.get('y'))})"
