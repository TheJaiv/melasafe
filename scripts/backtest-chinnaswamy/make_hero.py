"""The front page's closing video of the 3 lakh run, with no words baked in: the page draws the clock, the counts and the
gate names itself, so they stay sharp, can be read in Hindi and follow the light or dark theme.

Usage, on a Mac, with the recording make_video.py also uses (npx tsx run.ts three-open 300000 2025 --record):
  python3 make_hero.py raw/three-open-300000 [still]
writes public/home/sim-full-{light,dark}.{mp4,jpg} and src/app/home/full.json. "still" writes only the pictures.
The whole frontage from 2 PM to 5:30 PM, as in make_video.py; the poster is the moment with the most street at crush
density. The streets and the densities are the run's; nothing is drawn by hand.
"""
import json
import math
import pathlib
import shutil
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).parent
ROOT = HERE / "../.."
run = pathlib.Path(sys.argv[1])
STILL = len(sys.argv) > 2 and sys.argv[2] == "still"
meta = json.loads(run.with_suffix(".json").read_text())
W, H, (X0, X1, Y0, Y1), rows = meta["w"], meta["h"], meta["crop"], meta["rows"]
frames = np.fromfile(run.with_suffix(".bin"), np.uint8).reshape(len(rows), H, W) / 25
worst = int(np.argmax((frames >= 5).sum((1, 2))))

FPS = 20
# People per m² and colours: densityBand() in src/app/scenario.ts.
EDGES, COLOURS = [3, 5, 7], ["#2e8540", "#e8a400", "#d0021b", "#7a0010"]
THEMES = {
    "light": {"paper": "#f1f0ec", "street": "#dddcd6", "grounds": "#fafaf8", "line": "#a3a29b", "crowd": COLOURS},
    "dark": {"paper": "#161614", "street": "#302f2b", "grounds": "#1d1d1a", "line": "#5c5b54", "crowd": COLOURS},
}
# West edge, north edge, width and height in metres; pixels a metre; the recorded moments shown; kbit/s.
BOX, PX, ORDER, KBPS = (X0, Y1, W, H), 3, list(range(len(rows))) + [len(rows) - 1] * 50, 1100
# The gates worth naming: the open ones and those where people died (the state's memo to the High Court).
NAMED = ["G1", "G2", "G6", "G7", "G18"]

streets = json.loads((HERE / "chinnaswamy_sim.geojson").read_text())
brief = json.loads((HERE / "scenario.json").read_text())
LAT, LON = brief["coordinates"]["origin_lat"], brief["coordinates"]["origin_lon"]
KIND_WIDTH = {"primary": 14, "secondary": 12, "primary_link": 8, "secondary_link": 8, "tertiary": 10,
              "unclassified": 8, "residential": 8, "service": 5, "footway": 3, "path": 3, "cycleway": 3, "steps": 3}


def xy(c):
    return ((c[0] - LON) * 111320 * math.cos(math.radians(LAT)), (c[1] - LAT) * 111320)


def base(box, s, theme):
    """Streets and the stadium grounds, drawn at twice the size and made smaller so the edges are smooth."""
    west, north, wide, high = box
    k = 2 * s
    im = Image.new("RGB", (wide * k, high * k), theme["paper"])
    d = ImageDraw.Draw(im)

    def px(c):
        x, y = xy(c)
        return ((x - west) * k, (north - y) * k)

    for f in streets["features"]:
        p, g = f["properties"], f["geometry"]
        w = brief["road_width_m_ASSUMED"].get(p.get("name")) or KIND_WIDTH.get(p.get("highway"))
        if g["type"] != "LineString" or not w:
            continue
        pts = [px(c) for c in g["coordinates"]]
        d.line(pts, fill=theme["street"], width=round(w * k), joint="curve")
        for x, y in pts:
            r = w * k / 2
            d.ellipse((x - r, y - r, x + r, y + r), fill=theme["street"])
    for f in streets["features"]:
        p, g = f["properties"], f["geometry"]
        if g["type"] == "Polygon" and ((p.get("leisure") == "sports_centre" and p.get("name") is None and len(g["coordinates"][0]) >= 15)
                                       or p.get("name") == "Mahatma Gandhi Park"):
            d.polygon([px(c) for c in g["coordinates"][0]], fill=theme["grounds"], outline=theme["line"], width=max(2, k // 2))
    return im.resize((wide * s, high * s), Image.LANCZOS)


def window(frame, box):
    """The recording's cells inside the box; nothing where the box reaches past the recording."""
    west, north, wide, high = box
    out = np.zeros((high, wide), frame.dtype)
    col, row = west - X0, Y1 - north
    a, b, c, e = max(0, row), min(H, row + high), max(0, col), min(W, col + wide)
    out[a - row:b - row, c - col:e - col] = frame[a:b, c:e]
    return out


def dot(s):
    """One person: a round dot a little wider than its 1 m square, so packed squares close up."""
    k = 4 * s
    im = Image.new("L", (k, k), 0)
    ImageDraw.Draw(im).ellipse((0, 0, k - 1, k - 1), fill=255)
    return np.asarray(im.resize((s, s), Image.LANCZOS), np.float32) / 255


def picture(k, box, s, ground, theme, mask):
    cells = window(frames[k], box)
    band = np.where(cells > 0, np.digitize(cells, EDGES) + 1, 0)
    palette = np.array([[0, 0, 0]] + [list(bytes.fromhex(c[1:])) for c in theme["crowd"]], np.float32)
    colour = np.kron(palette[band], np.ones((s, s, 1), np.float32))
    # A crush is drawn solid; a thinner crowd shows as separate people.
    alpha = np.kron(np.where(band >= 3, 0.0, 1.0) * (band > 0), mask) + np.kron((band >= 3).astype(np.float32), np.ones((s, s), np.float32))
    alpha = alpha[..., None]
    mixed = np.asarray(ground, np.float32) * (1 - alpha) + colour * alpha
    return Image.fromarray(mixed.round().astype(np.uint8), "RGB")


out = ROOT / "public/home"
mask = dot(PX)
for tone, theme in THEMES.items():
    name = out / f"sim-full-{tone}"
    ground = base(BOX, PX, theme)
    picture(worst, BOX, PX, ground, theme, mask).save(name.with_suffix(".jpg"), quality=80, optimize=True, progressive=True)
    if STILL:
        continue
    size = (BOX[2] * PX, BOX[3] * PX)
    assert size[0] % 2 == 0 and size[1] % 2 == 0, "H.264 needs even sides"
    work = tempfile.TemporaryDirectory()
    made = pathlib.Path(work.name) / "video.mp4"
    encoder = subprocess.Popen(["swift", str(HERE / "encode.swift"), str(made), *map(str, size), str(FPS), str(KBPS)], stdin=subprocess.PIPE)
    drawn = (None, b"")
    for k in ORDER:
        if drawn[0] != k:
            drawn = (k, picture(k, BOX, PX, ground, theme, mask).convert("RGBA").tobytes())
        encoder.stdin.write(drawn[1])
    encoder.stdin.close()
    if encoder.wait() != 0:
        sys.exit("The encoder failed.")
    shutil.move(made, name.with_suffix(".mp4"))
    print(f"{name.name}: {len(ORDER) / FPS:.1f} s, {name.with_suffix('.mp4').stat().st_size / 1e6:.2f} MB")


def place(point, box):
    """Where a point falls on a picture, as a share of its width and height."""
    west, north, wide, high = box
    return [round((point[0] - west) / wide, 4), round((north - point[1]) / high, 4)]


layout = json.loads((HERE / "layout.json").read_text())
gates = {e["id"]: [sum(p[c] for p in e["points"]) / len(e["points"]) for c in "xy"] for e in layout["elements"] if e["kind"] == "gate"}
data = {
    "fps": FPS,
    "startClock": meta["startClock"],
    "stepSec": rows[1]["tSec"] - rows[0]["tSec"],
    "fullAtSec": None if meta["fullAtMin"] is None else meta["fullAtMin"] * 60,
    "capacity": meta["capacity"],
    "worst": worst,
    "outside": [round(r["outside"], -2) for r in rows],
    "width": BOX[2] * PX,
    "height": BOX[3] * PX,
    "order": ORDER,
    "gates": {g: place(gates[g], BOX) for g in NAMED},
}
(ROOT / "src/app/home/full.json").write_text(json.dumps(data, separators=(",", ":")))
print(f"worst moment: row {worst}, {rows[worst]['tSec'] / 60:.0f} min after {meta['startClock']}")
