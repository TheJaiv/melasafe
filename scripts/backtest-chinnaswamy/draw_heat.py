"""Draw the model's crush minutes over the Chinnaswamy frontage as a black-and-white SVG.

Usage: python3 -I draw_heat.py <heat.json> <out.svg> "<title>"
Black squares: minutes with someone at 5 people/m2 or more (2 m squares). Grey rings: gates where
people died, per the state government's memo to the Karnataka High Court.
"""
import json
import math
import pathlib
import sys

HERE = pathlib.Path(__file__).parent
heat_path, out_path, title = sys.argv[1], sys.argv[2], sys.argv[3]
heat = json.load(open(heat_path))
layout = json.load(open(HERE / "layout.json"))
gj = json.load(open(pathlib.Path(sys.argv[4]) if len(sys.argv) > 4 else HERE / "chinnaswamy_sim.geojson"))
sc = json.load(open(HERE / "scenario.json"))
LAT, LON = sc["coordinates"]["origin_lat"], sc["coordinates"]["origin_lon"]
K = 111320.0

X0, X1, Y0, Y1 = -215, 215, -265, 135  # crop, metres
S = 1.6  # px per metre
Wpx, Hpx = (X1 - X0) * S, (Y1 - Y0) * S


def px(x, y):
    return ((x - X0) * S, (Y1 - y) * S)


def xy(c):
    return ((c[0] - LON) * K * math.cos(math.radians(LAT)), (c[1] - LAT) * K)


ROAD_WIDTH = {**sc["road_width_m_ASSUMED"]}
KIND_WIDTH = {"primary": 14, "secondary": 12, "primary_link": 8, "secondary_link": 8, "tertiary": 10,
              "unclassified": 8, "residential": 8, "service": 5, "footway": 3, "path": 3, "cycleway": 3, "steps": 3}

out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {Wpx:.0f} {Hpx + 86:.0f}" font-family="system-ui, sans-serif">',
       f'<rect width="{Wpx:.0f}" height="{Hpx + 86:.0f}" fill="#fff"/>']
# Streets.
for f in gj["features"]:
    p, g = f["properties"], f["geometry"]
    if g["type"] != "LineString":
        continue
    w = ROAD_WIDTH.get(p.get("name")) or KIND_WIDTH.get(p.get("highway"))
    if not w:
        continue
    pts = " ".join("%.1f,%.1f" % px(*xy(c)) for c in g["coordinates"])
    out.append(f'<polyline points="{pts}" fill="none" stroke="#e8e8e2" stroke-width="{w * S:.1f}" stroke-linecap="round" stroke-linejoin="round"/>')
# Stadium grounds outline.
for f in gj["features"]:
    p, g = f["properties"], f["geometry"]
    if g["type"] == "Polygon" and ((p.get("leisure") == "sports_centre" and p.get("name") is None and len(g["coordinates"][0]) >= 15)
                                   or p.get("name") == "Mahatma Gandhi Park"):
        pts = " ".join("%.1f,%.1f" % px(*xy(c)) for c in g["coordinates"][0])
        out.append(f'<polygon points="{pts}" fill="#fafaf7" stroke="#9a9a94" stroke-width="1"/>')
out.append('<text x="%.0f" y="%.0f" font-size="13" fill="#777" text-anchor="middle">Stadium grounds</text>' % px(10, 20))
# Heat.
cell = heat["cell"]
mn = heat["min"]
strips = []  # squares side by side with the same shade are drawn as one strip: a packed street is thousands of squares
for i, m in heat["squares"]:
    r, c = divmod(i, heat["w"])
    x, y = mn["x"] + c * cell, mn["y"] + r * cell
    if not (X0 <= x < X1 and Y0 <= y < Y1):
        continue
    a = round(min(1.0, 0.2 + 0.8 * m / 60), 2)
    if strips and strips[-1][:2] == [r, a] and strips[-1][3] == c - 1:
        strips[-1][3] = c
    else:
        strips.append([r, a, c, c])
for r, a, c0, c1 in strips:
    X, Y = px(mn["x"] + c0 * cell, mn["y"] + (r + 1) * cell)
    out.append(f'<rect x="{X:.1f}" y="{Y:.1f}" width="{(c1 - c0 + 1) * cell * S:.1f}" height="{cell * S:.1f}" fill="#111" fill-opacity="{a:.2f}"/>')
# Gates and reported deaths: labels sit inside the grounds, clear of the queues on the roads.
DEATHS = {"G1": 1, "G6": 2, "G7": 4}
for e in layout["elements"]:
    if e["kind"] != "gate":
        continue
    gx = (e["points"][0]["x"] + e["points"][1]["x"]) / 2
    gy = (e["points"][0]["y"] + e["points"][1]["y"]) / 2
    X, Y = px(gx, gy)
    east = e["id"] in ("G17", "G18", "G19", "G20", "G21")
    out.append(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="2.5" fill="#fff" stroke="#111" stroke-width="1"/>')
    lx = X + (-10 if east else 10)
    anchor = "end" if east else "start"
    label = e["id"].replace("G", "Gate ")
    if e["id"] in DEATHS:
        out.append(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="11" fill="none" stroke="#888" stroke-width="2" stroke-dasharray="3 2"/>')
        out.append(f'<text x="{lx + 6:.1f}" y="{Y + 4:.1f}" font-size="11" text-anchor="{anchor}"><tspan fill="#333">{label}</tspan>'
                   f'<tspan fill="#888"> · {DEATHS[e["id"]]} died</tspan></text>')
    else:
        out.append(f'<text x="{lx:.1f}" y="{Y + 4:.1f}" font-size="11" fill="#333" text-anchor="{anchor}">{label}</text>')
# Bracket for Gates 17-21 (4 died; the memo does not split them by gate), just outside Link Road.
g17 = next(e for e in layout["elements"] if e["id"] == "G17")
g21 = next(e for e in layout["elements"] if e["id"] == "G21")
(ax, ay), (bx, by) = px(g17["points"][0]["x"] + 14, g17["points"][0]["y"]), px(g21["points"][0]["x"] + 14, g21["points"][0]["y"])
out.append(f'<line x1="{ax:.1f}" y1="{ay:.1f}" x2="{bx:.1f}" y2="{by:.1f}" stroke="#888" stroke-width="2" stroke-dasharray="3 2"/>')
mx, my = (ax + bx) / 2 + 8, (ay + by) / 2
out.append(f'<text x="{mx:.1f}" y="{my:.1f}" font-size="11" fill="#888">4 died at</text>')
out.append(f'<text x="{mx:.1f}" y="{my + 14:.1f}" font-size="11" fill="#888">Gates 17 to 21</text>')
# Scale bar and key.
sx, sy = px(X0 + 10, Y0 + 12)
out.append(f'<line x1="{sx:.1f}" y1="{sy:.1f}" x2="{sx + 50 * S:.1f}" y2="{sy:.1f}" stroke="#111" stroke-width="2"/>')
out.append(f'<text x="{sx:.1f}" y="{sy - 5:.1f}" font-size="11" fill="#333">50 m</text>')
out.append(f'<text x="8" y="{Hpx + 22:.0f}" font-size="14" fill="#111" font-weight="600">{title}</text>')
out.append(f'<text x="8" y="{Hpx + 42:.0f}" font-size="12" fill="#444">Black: minutes with someone at 5 people/m² or more in the model; darker is longer.</text>')
out.append(f'<text x="8" y="{Hpx + 58:.0f}" font-size="12" fill="#444">Grey dashed: where people died, per the state government\'s memo to the High Court.</text>')
out.append(f'<text x="8" y="{Hpx + 74:.0f}" font-size="12" fill="#444">Gate positions are estimates and may be tens of metres off. Map data © OpenStreetMap contributors.</text>')
out.append("</svg>")
pathlib.Path(out_path).write_text("\n".join(out))
print(out_path, len(out), "elements")
