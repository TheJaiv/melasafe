"""Turn a recorded run (run.ts --record) into the short silent video on the site and in the deck (C19).

Usage, on a Mac (encode.swift uses the system's own H.264 encoder, so there is no ffmpeg to install; needs Pillow and numpy):
  npx tsx run.ts three-open 300000 2025 --record
  python3 make_video.py raw/three-open-300000 ../../public/backtests/chinnaswamy-3-lakh
writes <out>.mp4 and <out>.jpg, the poster: the moment with the most street at crush density.

Each picture is one recorded moment, 30 seconds apart: the densest person in each 1 m square of street, in the app's own
colours. The clock, the people outside and "Stadium full" are read from the run; nothing on the picture is typed in.
"""
import json
import math
import pathlib
import shutil
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = pathlib.Path(__file__).parent
run, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
meta = json.loads(run.with_suffix(".json").read_text())
W, H, (X0, X1, Y0, Y1), rows = meta["w"], meta["h"], meta["crop"], meta["rows"]
frames = np.fromfile(run.with_suffix(".bin"), np.uint8).reshape(len(rows), H, W) / 25

S = 3  # px per metre
FPS = 20
HOLD = 1.5  # seconds on the last picture before it starts again
KBPS = 1000
# People per m² and colours: densityBand() in src/app/scenario.ts.
BANDS = [(0, "#2e8540", "under 3 per m²"), (3, "#e8a400", "3 to 5"), (5, "#d0021b", "5 to 7: crush risk"), (7, "#7a0010", "7 or more")]
PAPER, STREET, GROUNDS, LINE, INK, GREY = "#f3f3ee", "#dfdfd8", "#fbfbf8", "#9a9a94", "#1a1a1a", "#6b6b66"
# Reported deaths by gate, as in draw_heat.py: the state government's memo to the Karnataka High Court.
DEATHS = {"G1": 1, "G6": 2, "G7": 4}

# The gates people came in by: the open ones in this run.
OPEN = json.loads((HERE / "results" / f"{run.name}-2025.json").read_text())["cameInBy"]

layout = json.loads((HERE / "layout.json").read_text())
streets = json.loads((HERE / "chinnaswamy_sim.geojson").read_text())
brief = json.loads((HERE / "scenario.json").read_text())
LAT, LON = brief["coordinates"]["origin_lat"], brief["coordinates"]["origin_lon"]
KIND_WIDTH = {"primary": 14, "secondary": 12, "primary_link": 8, "secondary_link": 8, "tertiary": 10,
              "unclassified": 8, "residential": 8, "service": 5, "footway": 3, "path": 3, "cycleway": 3, "steps": 3}


def font(size, bold=False):
    return ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", size, index=1 if bold else 0)


def px(x, y, k=S):
    return ((x - X0) * k, (Y1 - y) * k)


def xy(c):
    return ((c[0] - LON) * 111320 * math.cos(math.radians(LAT)), (c[1] - LAT) * 111320)


def indian(n):
    """265000 as 2,65,000."""
    s = str(n)
    head, tail = s[:-3], s[-3:]
    while len(head) > 2:
        tail, head = head[-2:] + "," + tail, head[:-2]
    return f"{head},{tail}" if head else tail


def clock(sec):
    h, m = map(int, meta["startClock"].split(":"))
    m += h * 60 + int(sec // 60)
    return f"{(m // 60) % 12 or 12}:{m % 60:02d} {'AM' if m // 60 % 24 < 12 else 'PM'}"


def base():
    """Streets and the stadium outline, drawn at twice the size and made smaller so the edges are smooth."""
    k = 2 * S
    im = Image.new("RGB", (W * k, H * k), PAPER)
    d = ImageDraw.Draw(im)
    for f in streets["features"]:
        p, g = f["properties"], f["geometry"]
        w = brief["road_width_m_ASSUMED"].get(p.get("name")) or KIND_WIDTH.get(p.get("highway"))
        if g["type"] != "LineString" or not w:
            continue
        pts = [px(*xy(c), k) for c in g["coordinates"]]
        d.line(pts, fill=STREET, width=round(w * k), joint="curve")
        for x, y in pts:
            r = w * k / 2
            d.ellipse((x - r, y - r, x + r, y + r), fill=STREET)
    for f in streets["features"]:
        p, g = f["properties"], f["geometry"]
        if g["type"] == "Polygon" and ((p.get("leisure") == "sports_centre" and p.get("name") is None and len(g["coordinates"][0]) >= 15)
                                       or p.get("name") == "Mahatma Gandhi Park"):
            d.polygon([px(*xy(c), k) for c in g["coordinates"][0]], fill=GROUNDS, outline=LINE, width=4)
    return im.resize((W * S, H * S), Image.LANCZOS)


def dashed(d, a, b, fill, width):
    length = math.dist(a, b)
    for i in range(0, int(length), 12):
        p, q = i / length, min(1, (i + 7) / length)
        d.line((a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q), fill=fill, width=width)


def labels():
    """Gate names, where people died, the key and the credit: the same on every picture."""
    im = Image.new("RGBA", (W * S, H * S))
    d = ImageDraw.Draw(im)
    name = font(26)

    def text(at, words, fill, side):
        d.text(at, words, fill, name, side, stroke_width=4, stroke_fill=GROUNDS)

    for e in layout["elements"]:
        if e["kind"] != "gate":
            continue
        x, y = px(*(sum(p[c] for p in e["points"]) / 2 for c in "xy"))
        east = e["id"] in ("G17", "G18", "G19", "G20", "G21")
        d.ellipse((x - 5, y - 5, x + 5, y + 5), fill="#fff", outline=INK, width=2)
        words = e["id"].replace("G", "Gate ") + (" open" if e["id"] in OPEN else "")
        at = (x - 18, y) if east else (x + (28 if e["id"] in DEATHS else 18), y)
        text(at, words, INK, "rm" if east else "lm")
        if e["id"] in DEATHS:
            for a in range(0, 360, 30):
                d.arc((x - 20, y - 20, x + 20, y + 20), a, a + 18, GREY, 3)
            text((at[0] + name.getlength(words), y), f" · {DEATHS[e['id']]} died", GREY, "lm")
    ends = [next(e for e in layout["elements"] if e["id"] == g)["points"][0] for g in ("G17", "G21")]
    a, b = (px(p["x"] + 14, p["y"]) for p in ends)
    dashed(d, a, b, GREY, 3)
    d.multiline_text(((a[0] + b[0]) / 2 + 16, (a[1] + b[1]) / 2), "4 died at\nGates 17 to 21", GREY, name, "lm", spacing=6)
    credit, small = "© OpenStreetMap contributors", font(20)
    d.rectangle((W * S - small.getlength(credit) - 20, H * S - 34, W * S, H * S), fill="#ffffffe0")
    d.text((W * S - 10, H * S - 17), credit, "#444", small, "rm")
    return im


def panel(d, row):
    """The clock and the counts, in the empty stadium grounds."""
    x, y = px(-100, 112)
    d.text((x, y), clock(row["tSec"]), INK, font(100, True), "lt")
    d.text((x, y + 112), f"{indian(round(row['outside'], -2))} people outside", INK, font(52), "lt")
    if meta["fullAtMin"] is not None and row["tSec"] >= meta["fullAtMin"] * 60:
        d.text((x, y + 180), f"Stadium full: {indian(meta['capacity'])}", BANDS[2][1], font(52, True), "lt")


def key():
    """Under the map: what the colours mean, and that this is a simulation."""
    im = Image.new("RGB", (W * S, 110), "#fff")
    d = ImageDraw.Draw(im)
    x = 20
    for _, colour, text in BANDS:
        d.rectangle((x, 16, x + 30, 46), fill=colour)
        d.text((x + 40, 31), text, INK, font(30), "lm")
        x += 40 + font(30).getlength(text) + 44
    d.text((20, 80), "Simulation, not footage. Dashed grey: where people died, per the state's memo to the High Court.", INK, font(26), "lm")
    return im


BASE, LABELS, KEY = base(), labels(), key()
COLOURS = np.array([[0, 0, 0, 0]] + [[*bytes.fromhex(c[1:]), 255] for _, c, _ in BANDS], np.uint8)


def picture(k):
    people = frames[k]
    band = np.where(people > 0, np.digitize(people, [b for b, _, _ in BANDS[1:]]) + 1, 0)
    im = BASE.copy()
    crowd = Image.fromarray(COLOURS[band], "RGBA").resize((W * S, H * S), Image.NEAREST)
    im.paste(crowd, (0, 0), crowd)
    im.paste(LABELS, (0, 0), LABELS)
    panel(ImageDraw.Draw(im), rows[k])
    full = Image.new("RGB", (W * S, H * S + KEY.height))
    full.paste(im, (0, 0))
    full.paste(KEY, (0, H * S))
    return full


worst = int(np.argmax((frames >= 5).sum((1, 2))))
size = picture(worst).size
assert size[0] % 2 == 0 and size[1] % 2 == 0, "H.264 needs even sides"
if len(sys.argv) > 3:  # one still, to look at: make_video.py <run> <out> <minute>
    picture(int(float(sys.argv[3]) * 2)).save(out.with_suffix(".png"))
    sys.exit()
# Into a folder of its own: the encoder leaves a working file beside the video.
work = tempfile.TemporaryDirectory()
made = pathlib.Path(work.name) / "video.mp4"
encoder = subprocess.Popen(["swift", str(HERE / "encode.swift"), str(made), *map(str, size), str(FPS), str(KBPS)], stdin=subprocess.PIPE)
for k in list(range(len(rows))) + [len(rows) - 1] * round(HOLD * FPS):
    encoder.stdin.write(picture(k).convert("RGBA").tobytes())
encoder.stdin.close()
if encoder.wait() != 0:
    sys.exit("The encoder failed.")
shutil.move(made, out.with_suffix(".mp4"))
picture(worst).save(out.with_suffix(".jpg"), quality=82, optimize=True)
print(f"{len(rows) / FPS + HOLD:.1f} s, {out.with_suffix('.mp4').stat().st_size / 1e6:.2f} MB, poster at {clock(rows[worst]['tSec'])}, "
      f"{out.with_suffix('.jpg').stat().st_size / 1e3:.0f} KB")
