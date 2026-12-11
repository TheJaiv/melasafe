"""Read a photographed paper plan into LayoutElements (task C10, stretch).

The vision model marks positions on a 0..1000 grid over the image. We turn
those into metres around the image centre, using the real width of the drawn
area that the user confirms (`widthM`). x grows east (right), y grows north (up).
"""

import base64
import json
import math
import re
import struct
import time
from typing import Callable, List, Optional, Tuple

ALLOWED_MIME = ("image/png", "image/jpeg", "image/webp")
MAX_IMAGE_BYTES = 4_000_000
MAX_ELEMENTS = 60
GRID = 1000
M2_PER_CAR = 25  # parking space plus aisle
MIN_SECONDS_FOR_A_TRY = 8

LINE_KINDS = ("gate", "wall", "barrier")
AREA_KINDS = ("stall", "parking", "target")
POINT_KINDS = ("dropoff", "spawn")
KINDS = LINE_KINDS + AREA_KINDS + POINT_KINDS
ROLES = ("entry", "exit", "both")

# ask(content_parts, timeout_seconds) -> (text, model label)
AskImage = Callable[[list, float], Tuple[str, str]]

PROMPT = """This is a plan of a place seen from above, with north usually up: a hand-drawn or printed plan of a temple, mela ground, pandal or ghat, a housing society or campus plan, or a screenshot of an online map.
Find the elements below and reply with JSON only, no markdown:
{"elements": [{"kind": "wall", "points": [[x, y], [x, y]], "label": "", "role": ""}],
 "roads": [{"points": [[x, y], [x, y]], "name": ""}]}

Coordinates are integers from 0 to 1000 over the whole image: x from the left edge, y from the top edge.

Kinds:
- wall: a solid line people cannot cross (compound wall, fence, boundary). Follow one continuous line through its corners as one polyline, and stop where the line has a gap.
- gate: a gap or opening in a wall where people walk through, or a gate marked on the plan. Exactly two points: the two ends of the opening. role: "entry", "exit" or "both" (from the label; "both" if unclear).
- barrier: a barricade or rope line marked as such.
- stall: a closed shape people cannot walk through: a residential tower, block or wing, a clubhouse or other building (label it with its name, e.g. "Tower A", "B Wing", "Clubhouse"), a shop, counter or stage. List its corners in order. Halls people go into for the event (darshan hall, sanctum, pandal) are targets, not stalls.
- target: where visitors are going: a darshan hall, sanctum, pandal, ghat steps, or a lawn, ground or stage area labelled as the event place (for example "event lawn", "main stage area"), or the one lawn or ground on the plan when there is only one. Never the whole site or compound. If nothing like that is on the plan, leave it out; the user marks it. List its corners in order. A shape that is the target is never also a stall: list each shape once.
- parking: a closed shape for car parking, including "visitor parking", "stilt parking" and areas marked "P". List its corners in order.
- dropoff: one point where vehicles drop people (drop-off, auto or taxi stand).
- spawn: one point where walking visitors arrive (bus stop, lane mouth).

Roads: the centre line of every road cars can drive on: the internal roads inside the place, and the public road outside the main gate. Internal roads are often drawn as dashed or double lines, or as thin white or grey bands on an online map; a dashed loop around the buildings is a road. Follow each road through its bends, split it where roads meet, and give its written name, if any.

Use the label written on the plan for "label". Ignore arrows, the compass, titles, scale bars, shop and restaurant icons on online maps, and the paper or screen edge."""


class SketchError(Exception):
    """The image could not be read into a layout."""


# ---------------------------------------------------------------- image input


def decode_image(data_url: str) -> Tuple[str, bytes]:
    m = re.match(r"^data:(image/[a-z+]+);base64,(.*)$", data_url or "", re.S)
    if not m:
        raise ValueError("image must be a data URL: data:image/png;base64,...")
    mime = m.group(1)
    if mime not in ALLOWED_MIME:
        raise ValueError("image must be PNG, JPEG or WebP")
    try:
        data = base64.b64decode(m.group(2), validate=False)
    except ValueError:
        raise ValueError("image is not valid base64")
    if not data or len(data) > MAX_IMAGE_BYTES:
        raise ValueError("image must be under 4 MB")
    return mime, data


def image_size(data: bytes) -> Optional[Tuple[int, int]]:
    """Width and height in pixels for PNG, JPEG and WebP, without an imaging library."""
    if data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) >= 24:
        return struct.unpack(">II", data[16:24])
    if data[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(data):
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                i += 2
                continue
            length = struct.unpack(">H", data[i + 2 : i + 4])[0]
            if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                h, w = struct.unpack(">HH", data[i + 5 : i + 9])
                return w, h
            i += 2 + length
        return None
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP" and len(data) >= 30:
        chunk = data[12:16]
        if chunk == b"VP8X":
            w = 1 + int.from_bytes(data[24:27], "little")
            h = 1 + int.from_bytes(data[27:30], "little")
            return w, h
        if chunk == b"VP8 ":
            w, h = struct.unpack("<HH", data[26:30])
            return w & 0x3FFF, h & 0x3FFF
        if chunk == b"VP8L":
            b = data[21:25]
            w = 1 + (((b[1] & 0x3F) << 8) | b[0])
            h = 1 + (((b[3] & 0x0F) << 10) | (b[2] << 2) | ((b[1] & 0xC0) >> 6))
            return w, h
    return None


# ---------------------------------------------------------------- model output to elements


def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _close(a, b, tol):
    return math.hypot(a["x"] - b["x"], a["y"] - b["y"]) <= tol


def merge_lines(lines: List[list], tol: float) -> List[list]:
    """Join polylines whose ends meet, so one drawn wall stays one element."""
    lines = [list(l) for l in lines]
    joined = True
    while joined:
        joined = False
        for i in range(len(lines)):
            for j in range(i + 1, len(lines)):
                a, b = lines[i], lines[j]
                if _close(a[-1], b[0], tol):
                    new = a + b[1:]
                elif _close(a[-1], b[-1], tol):
                    new = a + b[-2::-1]
                elif _close(a[0], b[-1], tol):
                    new = b + a[1:]
                elif _close(a[0], b[0], tol):
                    new = b[::-1] + a[1:]
                else:
                    continue
                lines[i] = new
                del lines[j]
                joined = True
                break
            if joined:
                break
    return lines


def _area(points) -> float:
    s = 0.0
    for i, p in enumerate(points):
        q = points[(i + 1) % len(points)]
        s += p["x"] * q["y"] - q["x"] * p["y"]
    return abs(s) / 2


def parse_sketch(text: str, width_m: float, height_m: float) -> List[dict]:
    """Turn the model's reply into LayoutElements in metres, or raise ValueError."""
    body = re.sub(r"^\s*```(?:json)?|```\s*$", "", text or "").strip()
    start, end = body.find("{"), body.rfind("}")
    if start < 0 or end <= start:
        raise ValueError("no JSON object in the reply")
    data = json.loads(body[start : end + 1])
    raw = data.get("elements") if isinstance(data, dict) else None
    if not isinstance(raw, list):
        raise ValueError("elements missing")

    def to_m(pt):
        u = min(max(pt[0], 0), GRID) / GRID
        v = min(max(pt[1], 0), GRID) / GRID
        return {"x": round((u - 0.5) * width_m, 2), "y": round((0.5 - v) * height_m, 2)}

    found = {k: [] for k in KINDS}
    for item in raw[: MAX_ELEMENTS * 2]:
        if not isinstance(item, dict) or item.get("kind") not in KINDS:
            continue
        pts = [p for p in item.get("points") or [] if isinstance(p, (list, tuple)) and len(p) == 2 and _num(p[0]) and _num(p[1])]
        if not pts:
            continue
        kind = item["kind"]
        points = [to_m(p) for p in pts]
        label = str(item.get("label") or "").strip()[:40]
        if kind in LINE_KINDS:
            if len(points) < 2:
                continue
            if kind == "gate":
                points = [points[0], points[-1]]
        elif kind in AREA_KINDS:
            if len(points) == 2:  # a box given by two corners
                (a, b) = points
                points = [a, {"x": b["x"], "y": a["y"]}, b, {"x": a["x"], "y": b["y"]}]
            if len(points) > 3 and _close(points[0], points[-1], 0.01):
                points = points[:-1]  # first point repeated
            if len(points) < 3 or _area(points) < 0.5:
                continue
        else:
            points = [{"x": round(sum(p["x"] for p in points) / len(points), 2), "y": round(sum(p["y"] for p in points) / len(points), 2)}]
        found[kind].append({"points": points, "label": label, "role": item.get("role")})

    tol = 0.02 * max(width_m, height_m)
    for kind in ("wall", "barrier"):
        labels = [f["label"] for f in found[kind] if f["label"]]
        found[kind] = [{"points": l, "label": labels[0] if len(labels) == 1 else "", "role": None} for l in merge_lines([f["points"] for f in found[kind]], tol)]

    elements = []
    for kind in KINDS:
        for n, f in enumerate(found[kind], start=1):
            e = {"id": f"{kind}-{n}", "kind": kind, "points": f["points"]}
            if f["label"]:
                e["label"] = f["label"]
            if kind == "gate":
                a, b = f["points"]
                e["width"] = max(0.5, round(math.hypot(a["x"] - b["x"], a["y"] - b["y"]), 1))
                e["role"] = f["role"] if f["role"] in ROLES else "both"
            if kind == "parking":
                e["capacity"] = max(1, int(_area(f["points"]) // M2_PER_CAR))
            elements.append(e)
    if not elements:
        raise ValueError("no elements found")
    return elements[:MAX_ELEMENTS]


MAX_ROADS = 40
DROPOFF_REACH_M = 20  # a road this close to a gate gets a drop-off by the gate


def parse_roads(text: str, width_m: float, height_m: float) -> List[dict]:
    """Road centre lines from the model's reply, in metres: [{"points": [...], "name": ""}]. Missing or bad roads give []."""
    body = re.sub(r"^\s*```(?:json)?|```\s*$", "", text or "").strip()
    start, end = body.find("{"), body.rfind("}")
    try:
        data = json.loads(body[start : end + 1]) if 0 <= start < end else {}
    except ValueError:
        return []
    raw = data.get("roads") if isinstance(data, dict) else None
    if not isinstance(raw, list):
        return []
    roads = []
    for r in raw[: MAX_ROADS * 2]:
        if not isinstance(r, dict):
            continue
        pts = [p for p in r.get("points") or [] if isinstance(p, (list, tuple)) and len(p) == 2 and _num(p[0]) and _num(p[1])]
        if len(pts) < 2:
            continue
        points = []
        for p in pts:
            u = min(max(p[0], 0), GRID) / GRID
            v = min(max(p[1], 0), GRID) / GRID
            points.append({"x": round((u - 0.5) * width_m, 2), "y": round((0.5 - v) * height_m, 2)})
        length = sum(math.hypot(b["x"] - a["x"], b["y"] - a["y"]) for a, b in zip(points, points[1:]))
        if length < 2:  # a dot, not a road (a closed loop is fine)
            continue
        roads.append({"points": points, "name": str(r.get("name") or "").strip()[:40]})
    return roads[:MAX_ROADS]


def _nearest_on(points, p):
    best, best_d = None, math.inf
    for a, b in zip(points, points[1:]):
        dx, dy = b["x"] - a["x"], b["y"] - a["y"]
        t = 0 if dx == dy == 0 else max(0, min(1, ((p["x"] - a["x"]) * dx + (p["y"] - a["y"]) * dy) / (dx * dx + dy * dy)))
        q = {"x": round(a["x"] + t * dx, 2), "y": round(a["y"] + t * dy, 2)}
        d = math.hypot(q["x"] - p["x"], q["y"] - p["y"])
        if d < best_d:
            best, best_d = q, d
    return best, best_d


def add_dropoffs(elements: List[dict], roads: List[dict]) -> List[dict]:
    """A drop-off on the road by each gate a road reaches, unless one is already near that gate."""
    out = list(elements)
    have = [e["points"][0] for e in out if e["kind"] == "dropoff"]
    n = len(have)
    for g in [e for e in out if e["kind"] == "gate"]:
        mid = {"x": (g["points"][0]["x"] + g["points"][-1]["x"]) / 2, "y": (g["points"][0]["y"] + g["points"][-1]["y"]) / 2}
        if any(math.hypot(d["x"] - mid["x"], d["y"] - mid["y"]) <= DROPOFF_REACH_M for d in have):
            continue
        best = min((_nearest_on(r["points"], mid) for r in roads), key=lambda qd: qd[1], default=(None, math.inf))
        if best[0] is not None and best[1] <= DROPOFF_REACH_M:
            n += 1
            label = f"Drop-off by {g['label']}" if g.get("label") else "Drop-off"
            out.append({"id": f"dropoff-{n}", "kind": "dropoff", "points": [best[0]], "label": label})
            have.append(best[0])
    return out


# ---------------------------------------------------------------- request


def check_request(req) -> dict:
    """Validates {image, widthM, heightM?} and returns it with mime, bytes and heightM filled in."""
    if not isinstance(req, dict):
        raise ValueError("body must be a JSON object")
    width_m = req.get("widthM")
    if not _num(width_m) or not 5 <= width_m <= 2000:
        raise ValueError("widthM (real width of the drawn area, 5 to 2000 m) is required")
    mime, data = decode_image(req.get("image", ""))
    height_m = req.get("heightM")
    if not (_num(height_m) and 5 <= height_m <= 2000):
        size = image_size(data)
        height_m = width_m * size[1] / size[0] if size and size[0] else width_m
    return {"image": req["image"], "mime": mime, "bytes": data, "widthM": float(width_m), "heightM": round(float(height_m), 2)}


def read_sketch(req: dict, ask: AskImage, timeout_s: float = 45, clock=time.monotonic) -> Tuple[dict, str]:
    """Returns ({elements, widthM, heightM, model}, note). Raises SketchError if two tries fail."""
    start = clock()
    errors = []
    for attempt in range(2):
        remaining = timeout_s - (clock() - start)
        if remaining < MIN_SECONDS_FOR_A_TRY:
            errors.append("out of time")
            break
        prompt = PROMPT if attempt == 0 else PROMPT + "\n\nYour previous answer could not be used. Reply with the JSON object only."
        parts = [{"type": "input_text", "text": prompt}, {"type": "input_image", "image_url": req["image"]}]
        try:
            text, model = ask(parts, remaining)
            elements = parse_sketch(text, req["widthM"], req["heightM"])
            roads = parse_roads(text, req["widthM"], req["heightM"])
            elements = add_dropoffs(elements, roads)
            return {"elements": elements, "roads": roads, "widthM": req["widthM"], "heightM": req["heightM"], "model": model}, f"try {attempt + 1}"
        except Exception as e:  # model or answer failed: try again, then give up
            errors.append(f"{type(e).__name__}: {str(e)[:80]}" if isinstance(e, ValueError) else type(e).__name__)
    raise SketchError("; ".join(errors))
