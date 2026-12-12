"""Build a MelaSafe Layout of the Chinnaswamy Stadium frontage from the user's OSM extract.

Inputs: chinnaswamy_sim.geojson (OpenStreetMap as of 1 June 2025, with estimated gates) and scenario.json, next to this script.
Output: layout.json and meta.json next to this script, and with --demo the demo card's layout (src/demos/chinnaswamy.layout.json:
the same shapes, with ids the app does not draw, and the ticket checks of the slow-checks setup on every gate).

Method (following SIMULATION_BRIEF.md):
  - walkable = roads buffered to their (ASSUMED) widths plus footpaths, minus buildings,
    minus the stadium grounds; medians and barriers stay walls;
  - the stadium grounds (KSCA sports centre + Mahatma Gandhi Park, which holds Gates 1-3)
    are walled, with 3 m gates (ASSUMED) at the brief's estimated positions;
  - inside the grounds is the target, which holds 35,000 people (A37): then its gates shut;
  - arrival points are spawns with their ASSUMED shares (A35).
"""
import json
import math
import pathlib
import sys

import numpy as np

HERE = pathlib.Path(__file__).parent
SRC = HERE
gj = json.load(open(SRC / "chinnaswamy_sim.geojson"))
sc = json.load(open(SRC / "scenario.json"))

CAPACITY = 35000  # the top of the reported 32,000 to 35,000

LAT, LON = sc["coordinates"]["origin_lat"], sc["coordinates"]["origin_lon"]
K = 111320.0


def xy(c):
    return ((c[0] - LON) * K * math.cos(math.radians(LAT)), (c[1] - LAT) * K)


# Walk area box: every arrival point fits inside.
X0, X1, Y0, Y1 = -315, 300, -275, 255
W, H = X1 - X0, Y1 - Y0
cx = X0 + 0.5 + np.arange(W)
cy = Y0 + 0.5 + np.arange(H)
GX, GY = np.meshgrid(cx, cy)  # [row, col], row 0 = south


def seg_dist(ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy
    if L2 == 0:
        return np.hypot(GX - ax, GY - ay)
    t = np.clip(((GX - ax) * dx + (GY - ay) * dy) / L2, 0, 1)
    return np.hypot(GX - (ax + t * dx), GY - (ay + t * dy))


def poly_mask(pts):
    m = np.zeros((H, W), bool)
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        if y1 == y2:
            continue
        cond = (y1 > GY) != (y2 > GY)
        xint = (x2 - x1) * (GY - y1) / (y2 - y1) + x1
        m ^= cond & (GX < xint)
    return m


ROAD_WIDTH = {**sc["road_width_m_ASSUMED"]}  # by name: Queen's 18, Link 8, Cubbon 20, MG 22
KIND_WIDTH = {  # ASSUMED, by OSM highway kind, for roads the brief does not name
    "primary": 14, "secondary": 12, "primary_link": 8, "secondary_link": 8, "tertiary": 10,
    "unclassified": 8, "residential": 8, "service": 5, "footway": 3, "path": 3, "cycleway": 3,
    "steps": 3, "pedestrian": 6,
}

walk = np.zeros((H, W), bool)
walls = []  # medians and barriers, kept as walls
buildings = np.zeros((H, W), bool)
grounds = np.zeros((H, W), bool)

for f in gj["features"]:
    p, g = f["properties"], f["geometry"]
    if g["type"] == "Polygon":
        pts = [xy(c) for c in g["coordinates"][0]][:-1]
        if "building" in p:
            # Underground buildings (the Cubbon Park metro station box, layer -1) do not block the street.
            if p.get("location") == "underground" or str(p.get("layer", "0")).startswith("-"):
                continue
            buildings |= poly_mask(pts)
        elif p.get("leisure") == "sports_centre" and p.get("name") is None and len(pts) >= 14:
            grounds |= poly_mask(pts)  # the KSCA grounds around the stadium
        elif p.get("name") == "Mahatma Gandhi Park":
            grounds |= poly_mask(pts)  # holds Gates 1 to 3 on Queen's Road
    elif g["type"] == "LineString":
        pts = [xy(c) for c in g["coordinates"]]
        hw = p.get("highway")
        if p.get("barrier") in ("median", "jersey_barrier", "wall", "fence"):
            walls.append(pts)
            continue
        width = ROAD_WIDTH.get(p.get("name")) or KIND_WIDTH.get(hw)
        if not width:
            continue
        d = np.full((H, W), np.inf)
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            d = np.minimum(d, seg_dist(ax, ay, bx, by))
        walk |= d <= width / 2

walk &= ~buildings
walk &= ~grounds

# Boundary band of the grounds: grounds cells with any of 8 neighbours outside the grounds.
pad = np.pad(grounds, 1, constant_values=False)
outside_nb = np.zeros((H, W), bool)
for dr in (-1, 0, 1):
    for dc in (-1, 0, 1):
        if dr or dc:
            outside_nb |= ~pad[1 + dr:1 + dr + H, 1 + dc:1 + dc + W]
band = grounds & outside_nb
inner = grounds & ~band


def cell_xy(r, c):
    return (X0 + c + 0.5, Y0 + r + 0.5)


def runs_of(row):
    """(start, end) column pairs of True runs in one row."""
    v = np.concatenate([[False], row, [False]]).astype(np.int8)
    d = np.diff(v)
    starts = np.nonzero(d == 1)[0]
    ends = np.nonzero(d == -1)[0] - 1
    return list(zip(starts.tolist(), ends.tolist()))


def row_runs(mask):
    for r in range(mask.shape[0]):
        for s, e in runs_of(mask[r]):
            yield r, s, e


def rects(mask):
    """Row runs merged with identical runs in the rows above."""
    open_ = {}
    out = []
    for r in range(H + 1):
        runs = set(runs_of(mask[r])) if r < H else set()
        for key in list(open_):
            if key not in runs:
                r0 = open_.pop(key)
                out.append((key[0], r0, key[1], r - 1))
        for key in runs:
            open_.setdefault(key, r)
    return out


elements = []
# Everything outside the grounds that is not walkable is a stall (buildings, blocks, parks, lawns).
blocked = ~walk & ~grounds
for i, (c0, r0, c1, r1) in enumerate(rects(blocked)):
    x0, y0 = X0 + c0, Y0 + r0
    x1, y1 = X0 + c1 + 1, Y0 + r1 + 1
    elements.append({"id": f"block-{i}", "kind": "stall", "points": [
        {"x": x0, "y": y0}, {"x": x1, "y": y0}, {"x": x1, "y": y1}, {"x": x0, "y": y1}]})
# The grounds' boundary band as walls (one wall per row run).
for i, (r, s, e) in enumerate(row_runs(band)):
    a, b = cell_xy(r, s), cell_xy(r, e)
    elements.append({"id": f"grounds-wall-{i}", "kind": "wall",
                     "points": [{"x": a[0], "y": a[1]}, {"x": b[0], "y": b[1]}]})
for i, pts in enumerate(walls):
    elements.append({"id": f"median-{i}", "kind": "wall", "points": [{"x": x, "y": y} for x, y in pts]})
# Inside the grounds is the target (row-run rectangles).
for i, (c0, r0, c1, r1) in enumerate(rects(inner)):
    x0, y0 = X0 + c0, Y0 + r0
    x1, y1 = X0 + c1 + 1, Y0 + r1 + 1
    elements.append({"id": f"inside-{i}", "kind": "target", "label": "Inside the stadium grounds", "capacity": CAPACITY, "points": [
        {"x": x0, "y": y0}, {"x": x1, "y": y0}, {"x": x1, "y": y1}, {"x": x0, "y": y1}]})

# Gates: on the band, nearest to the brief's estimated position, next to a walkable cell.
walk_nb = np.zeros((H, W), bool)
pw = np.pad(walk, 1, constant_values=False)
for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
    walk_nb |= pw[1 + dr:1 + dr + H, 1 + dc:1 + dc + W]
front = band & walk_nb
fr, fc = np.nonzero(front)
fx, fy = X0 + fc + 0.5, Y0 + fr + 0.5
gates_meta = []
for g in sc["gates"]:
    d = np.hypot(fx - g["x_m"], fy - g["y_m"])
    j = int(np.argmin(d))
    px, py = fx[j], fy[j]
    near = np.hypot(fx - px, fy - py) <= 4
    pts = np.stack([fx[near], fy[near]], 1)
    pts = pts - pts.mean(0)
    u, s, vt = np.linalg.svd(pts, full_matrices=False)
    tx, ty = vt[0]
    half = g["width_m_ASSUMED"] / 2
    elements.append({"id": g["id"], "kind": "gate", "role": "entry", "width": g["width_m_ASSUMED"],
                     "label": f"Gate {g['id'][1:]} ({g['road']})",
                     "points": [{"x": round(px - tx * half, 2), "y": round(py - ty * half, 2)},
                                {"x": round(px + tx * half, 2), "y": round(py + ty * half, 2)}]})
    gates_meta.append({"id": g["id"], "road": g["road"], "x": round(float(px), 1), "y": round(float(py), 1),
                       "moved_m": round(float(d[j]), 1)})

# Spawns: each arrival point snapped to the nearest walkable cell, with its share of the people.
wr, wc = np.nonzero(walk)
wx, wy = X0 + wc + 0.5, Y0 + wr + 0.5
spawns_meta = []
for a in sc["arrivals"]:
    d = np.hypot(wx - a["x_m"], wy - a["y_m"])
    j = int(np.argmin(d))
    elements.append({"id": f"arrive-{a['name'][:12]}-0", "kind": "spawn", "label": a["name"], "share": a["share_percent_ASSUMED"],
                     "points": [{"x": float(wx[j]), "y": float(wy[j])}]})
    spawns_meta.append({"name": a["name"], "x": float(wx[j]), "y": float(wy[j]), "moved_m": round(float(d[j]), 1), "share": a["share_percent_ASSUMED"]})

layout = {
    "version": 1,
    "name": "M. Chinnaswamy Stadium frontage, layout before June 2025 (approximate)",
    "origin": {"lat": LAT, "lng": LON},
    "walkArea": {"min": {"x": X0, "y": Y0}, "max": {"x": X1, "y": Y1}},
    "elements": elements,
    "roads": {"nodes": [], "segments": []},
}
json.dump(layout, open(HERE / "layout.json", "w"))
json.dump({"gates": gates_meta, "spawns": spawns_meta, "walk_cells": int(walk.sum()), "grounds_cells": int(grounds.sum()),
           "elements": len(elements)}, open(HERE / "meta.json", "w"), indent=1)
print(json.dumps({"elements": len(elements), "walk_cells": int(walk.sum()), "grounds_cells": int(grounds.sum())}))
for g in gates_meta:
    print(g)
for s in spawns_meta:
    print(s)

if "--demo" in sys.argv:
    MASK = {"block-": "mask-block-", "grounds-wall-": "mask-wall-", "inside-": "mask-inside-"}
    demo_elements = []
    for e in elements:
        head = next((h for h in MASK if e["id"].startswith(h)), None)
        new_id = MASK[head] + e["id"][len(head):] if head else e["id"].replace(" ", "-")
        demo_elements.append({**e, "id": new_id,
                              **({"throughputPerMin": 30} if e["kind"] == "gate" else {})})
    demo = {**layout, "name": "Chinnaswamy Stadium frontage, 4 June 2025 (approximate reconstruction)", "elements": demo_elements}
    json.dump(demo, open(HERE / "../../src/demos/chinnaswamy.layout.json", "w"), separators=(",", ":"))
