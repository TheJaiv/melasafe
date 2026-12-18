"""Draws what home-sim.ts recorded as the silent video behind the front page's headline, one dot to a person, with no words
baked in: the page writes the clock and the counts.

Usage, on a Mac (backtest-chinnaswamy/encode.swift uses the system's own H.264 encoder; needs Pillow and numpy):
  python3 home-sim.py <folder> [still]
writes public/home/sim-hero-{light,dark}.{mp4,jpg} and src/app/home/hero.json. "still" writes only the pictures.
The poster is the last moment, the fullest one, and the video holds on it at both ends.
"""
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).parent
ROOT = HERE / ".."
folder = pathlib.Path(sys.argv[1])
STILL = len(sys.argv) > 2 and sys.argv[2] == "still"
scene = json.loads((folder / "scene.json").read_text())

raw = np.fromfile(folder / "frames.bin", np.float32)
frames, i = [], 0
while i < len(raw):
    n, c = int(raw[i]), int(raw[i + 1])
    a = i + 2
    frames.append((raw[a:a + 2 * n].reshape(n, 2), raw[a + 2 * n:a + 3 * n], raw[a + 3 * n:a + 3 * n + 2 * c].reshape(c, 2)))
    i = a + 3 * n + 2 * c

W, H, FPS, KBPS = 1440, 900, 30, 1500
# Metres: the temple stands right of centre, clear of the words on the left.
WEST, NORTH, WIDE = -148.0, 74.0, 232.0
S = W / WIDE
HOLD_FIRST, HOLD_LAST = 45, 75
# People per m² and colours: densityBand() in src/app/scenario.ts.
EDGES, BANDS = [3, 5, 7], ["#2e8540", "#e8a400", "#d0021b", "#7a0010"]
THEMES = {
    "light": {"ground": "#f1f0ec", "road": "#ffffff", "building": "#dcdad2", "temple": "#fbfbf9", "wall": "#6d6c66",
              "parking": "#e7e5de", "car": "#8f8e87", "crowd": BANDS},
    "dark": {"ground": "#161614", "road": "#2b2a26", "building": "#24231f", "temple": "#1f1e1b", "wall": "#8b8a82",
             "parking": "#1f1e1b", "car": "#77766f", "crowd": ["#3ba455", "#f0ac00", "#e0182f", "#a30518"]},
}
ROAD_M = {"primary": 11, "secondary": 10, "tertiary": 8, "residential": 6, "unclassified": 6, "service": 4}


def px(p, k=1):
    return ((p["x"] - WEST) * S * k, (NORTH - p["y"]) * S * k)


def base(t):
    k = 2
    im = Image.new("RGB", (W * k, H * k), t["ground"])
    d = ImageDraw.Draw(im)

    def poly(e, **how):
        d.polygon([px(p, k) for p in e["points"]], **how)

    def line(points, fill, width):
        pts = [px(p, k) for p in points]
        d.line(pts, fill=fill, width=max(1, round(width * S * k)), joint="curve")
        r = width * S * k / 2
        for x, y in pts:
            d.ellipse((x - r, y - r, x + r, y + r), fill=fill)

    for road in scene["roads"]["segments"]:
        line(road["points"], t["road"], ROAD_M.get(road.get("kind"), 4))
    for e in scene["elements"]:
        if e["kind"] == "parking":
            poly(e, fill=t["parking"])
        if e["kind"] == "stall":
            poly(e, fill=t["building"])
    for e in scene["elements"]:
        if e["kind"] == "wall":
            line(e["points"], t["wall"], 1.0)
    for e in scene["elements"]:
        if e["kind"] == "target":
            poly(e, fill=t["temple"], outline=t["wall"], width=3 * k)
    return im.resize((W, H), Image.LANCZOS)


def dot(diameter, colour):
    """A smooth round dot, as a picture to paste."""
    k, size = 4, int(np.ceil(diameter))
    mask = Image.new("L", (size * k, size * k), 0)
    pad = (size - diameter) * k / 2
    ImageDraw.Draw(mask).ellipse((pad, pad, size * k - pad, size * k - pad), fill=255)
    return Image.new("RGB", (size, size), colour), mask.resize((size, size), Image.LANCZOS)


def square(side, colour):
    """A car: a rounded square, so it does not read as a person."""
    k, size = 4, int(np.ceil(side))
    mask = Image.new("L", (size * k, size * k), 0)
    pad = (size - side) * k / 2
    ImageDraw.Draw(mask).rounded_rectangle((pad, pad, size * k - pad, size * k - pad), radius=side * k / 5, fill=255)
    return Image.new("RGB", (size, size), colour), mask.resize((size, size), Image.LANCZOS)


def picture(frame, ground, sprites, car):
    people, density, cars = frame
    im = ground.copy()

    def paste(sprite, x, y):
        fill, mask = sprite
        half = fill.width / 2
        im.paste(fill, (round((x - WEST) * S - half), round((NORTH - y) * S - half)), mask)

    for x, y in cars:
        paste(car, x, y)
    band = np.digitize(density, EDGES)
    for k in np.argsort(band, kind="stable"):  # the worst drawn last, so it stays visible
        paste(sprites[band[k]], people[k][0], people[k][1])
    return im


out = ROOT / "public/home"
order = [len(frames) - 1] * HOLD_FIRST + list(range(len(frames))) + [len(frames) - 1] * HOLD_LAST
for tone, theme in THEMES.items():
    ground = base(theme)
    sprites = [dot(1.15 * S, c) for c in theme["crowd"]]
    car = square(2.6 * S, theme["car"])
    name = out / f"sim-hero-{tone}"
    picture(frames[-1], ground, sprites, car).save(name.with_suffix(".jpg"), quality=80, optimize=True, progressive=True)
    if STILL:
        continue
    work = tempfile.TemporaryDirectory()
    made = pathlib.Path(work.name) / "video.mp4"
    encoder = subprocess.Popen(["swift", str(HERE / "backtest-chinnaswamy/encode.swift"), str(made), str(W), str(H), str(FPS), str(KBPS)], stdin=subprocess.PIPE)
    last = (None, b"")
    for k in order:
        if last[0] != k:
            last = (k, picture(frames[k], ground, sprites, car).convert("RGBA").tobytes())
        encoder.stdin.write(last[1])
    encoder.stdin.close()
    if encoder.wait() != 0:
        sys.exit("The encoder failed.")
    shutil.move(made, name.with_suffix(".mp4"))
    print(f"{name.name}: {len(order) / FPS:.1f} s, {name.with_suffix('.mp4').stat().st_size / 1e6:.2f} MB")

h, m = map(int, scene["startClock"].split(":"))
data = {
    "fps": FPS,
    "width": W,
    "height": H,
    "order": order,
    # Each recorded second: minutes after midnight, people on the ground, and people standing at crush density.
    "minute": [h * 60 + m + int(t // 60) for t in scene["tSec"]],
    "people": [len(f[0]) for f in frames],
    "crush": [int((f[1] >= 5).sum()) for f in frames],
}
(ROOT / "src/app/home/hero.json").write_text(json.dumps(data, separators=(",", ":")))
print(f"{len(frames)} moments, {data['people'][-1]} people at the last")
