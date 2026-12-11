"""Draws public/demos/society-plan.png: a clean, printed-style site plan of the made-up
Shanti Vihar society (task C13), from the same layout as src/shared/society.ts.
Used by B14 (plan image on the map), C12 (reading plans) and the demo video.

Run from the repo root:
    npx tsx -e "import {shantiVihar} from './src/shared/society'; console.log(JSON.stringify(shantiVihar))" > /tmp/society.json
    ai/.venv/bin/python ai/draw_society_plan.py /tmp/society.json
Needs Pillow (ai/requirements.txt). Black and grey only, like a photocopied society plan.
"""

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "demos" / "society-plan.png"
S = 6  # pixels per metre
MARGIN = 70
INK = (25, 25, 25)
GREY = (120, 120, 120)
LIGHT = (225, 225, 220)


def font(size, bold=False):
    for name in (["Arial Bold.ttf", "Arial.ttf"] if bold else ["Arial.ttf"]):
        for folder in ("/System/Library/Fonts/Supplemental/", "/Library/Fonts/", "/usr/share/fonts/truetype/dejavu/"):
            try:
                return ImageFont.truetype(folder + name, size)
            except OSError:
                continue
    return ImageFont.load_default()


def main(layout_path):
    layout = json.loads(Path(layout_path).read_text())
    lo, hi = layout["walkArea"]["min"], layout["walkArea"]["max"]
    w = int((hi["x"] - lo["x"]) * S + 2 * MARGIN)
    h = int((hi["y"] - lo["y"]) * S + 2 * MARGIN + 60)
    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)

    def px(p):
        return (MARGIN + (p["x"] - lo["x"]) * S, MARGIN + 60 + (hi["y"] - p["y"]) * S)

    def label(text, at, size=24, bold=False, fill=INK):
        f = font(size, bold)
        box = d.textbbox((0, 0), text, font=f)
        x, y = px(at)
        d.text((x - (box[2] - box[0]) / 2, y - (box[3] - box[1]) / 2), text, font=f, fill=fill)

    def centre(points):
        return {"x": sum(p["x"] for p in points) / len(points), "y": sum(p["y"] for p in points) / len(points)}

    # Roads: the public road wide, internal roads as narrower grey bands with a dashed centre line.
    for seg in layout["roads"]["segments"]:
        a, b = (px(p) for p in seg["points"][:2])
        if seg["kind"] == "service":
            half = 2.5 * S
            d.rectangle([min(a[0], b[0]) - half, min(a[1], b[1]) - half, max(a[0], b[0]) + half, max(a[1], b[1]) + half], fill=LIGHT)
        else:
            x0, x1 = MARGIN, w - MARGIN
            y = a[1]
            d.rectangle([x0, y - 7 * S / 2, x1, y + 7 * S / 2], fill=LIGHT)
            d.line([(x0, y), (x1, y)], fill="white", width=3)
    for seg in layout["roads"]["segments"]:
        if seg["kind"] != "service":
            continue
        a, b = (px(p) for p in seg["points"][:2])
        n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) / 14) or 1
        for i in range(0, n, 2):
            t0, t1 = i / n, min(1, (i + 1) / n)
            d.line([(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0), (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)], fill="white", width=2)
    loop = [seg for seg in layout["roads"]["segments"] if seg.get("name") == "Inner loop"]
    if loop:
        top = max(loop, key=lambda seg: seg["points"][0]["y"] + seg["points"][-1]["y"])
        mid_x = (top["points"][0]["x"] + top["points"][-1]["x"]) / 2
        label("INNER ROAD", {"x": mid_x, "y": top["points"][0]["y"] + 5}, 18, True, GREY)
    road_y = next(seg for seg in layout["roads"]["segments"] if seg["kind"] != "service")["points"][0]["y"]
    label("LINK ROAD", {"x": lo["x"] + 30, "y": road_y}, 22, True, GREY)

    by_kind = {}
    for e in layout["elements"]:
        by_kind.setdefault(e["kind"], []).append(e)

    for e in by_kind.get("parking", []):
        d.rectangle([px({"x": min(p["x"] for p in e["points"]), "y": max(p["y"] for p in e["points"])}), px({"x": max(p["x"] for p in e["points"]), "y": min(p["y"] for p in e["points"])})], outline=INK, width=3)
        c = centre(e["points"])
        narrow = max(p["x"] for p in e["points"]) - min(p["x"] for p in e["points"]) < 25
        label("P", {"x": c["x"], "y": c["y"] + 3}, 40, True)
        if narrow:  # stack the words so they stay inside the lot
            for i, word in enumerate([*e["label"].upper().split(" "), f'({e["capacity"]})']):
                label(word, {"x": c["x"], "y": c["y"] - 5 - i * 3.5}, 15)
        else:
            label(f'{e["label"].upper()} ({e["capacity"]})', {"x": c["x"], "y": c["y"] - 5}, 18)
    for e in by_kind.get("target", []):
        d.rectangle([px(e["points"][3]), px(e["points"][1])], outline=INK, width=2)
        c = centre(e["points"])
        label(e["label"].upper(), c, 26, True)
    for e in by_kind.get("stall", []):
        d.rectangle([px(e["points"][3]), px(e["points"][1])], fill=LIGHT, outline=INK, width=3)
        label(e["label"].upper(), centre(e["points"]), 22, True)
    for e in by_kind.get("wall", []):
        d.line([px(p) for p in e["points"]], fill=INK, width=7, joint="curve")
    for e in by_kind.get("gate", []):
        a, b = (px(p) for p in e["points"])
        d.line([a, b], fill="white", width=11)
        for end in (a, b):
            d.line([(end[0], end[1] - 14), (end[0], end[1] + 14)], fill=INK, width=4)
        c = centre(e["points"])
        label(e["label"].upper(), {"x": c["x"], "y": c["y"] + 6}, 18, True)
    for e in by_kind.get("dropoff", []):
        label("DROP-OFF", {"x": e["points"][0]["x"] - 9, "y": e["points"][0]["y"]}, 16, False, GREY)

    title = font(30, True)
    d.text((MARGIN, 24), "SHANTI VIHAR CO-OP HOUSING SOCIETY  -  SITE PLAN", font=title, fill=INK)
    d.text((MARGIN, 62), "Made-up sample plan for the MelaSafe demo. Not a real place.", font=font(20), fill=GREY)

    # North arrow and a 50 m scale bar, bottom right.
    ax, ay = w - MARGIN - 40, h - MARGIN - 70
    d.polygon([(ax, ay - 40), (ax - 15, ay + 5), (ax + 15, ay + 5)], fill=INK)
    d.text((ax - 8, ay + 10), "N", font=font(24, True), fill=INK)
    sx, sy = w - MARGIN - 60 - 50 * S - 40, h - MARGIN - 30
    d.line([(sx, sy), (sx + 50 * S, sy)], fill=INK, width=4)
    for x in (sx, sx + 25 * S, sx + 50 * S):
        d.line([(x, sy - 8), (x, sy + 8)], fill=INK, width=3)
    d.text((sx, sy + 12), "0", font=font(18), fill=INK)
    d.text((sx + 50 * S - 30, sy + 12), "50 m", font=font(18), fill=INK)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    im.save(OUT, optimize=True)
    print(f"{OUT.relative_to(ROOT)}: {w} x {h} px, {S} px per metre")


if __name__ == "__main__":
    main(sys.argv[1])
