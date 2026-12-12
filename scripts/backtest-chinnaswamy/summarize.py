"""Print the per-gate and per-road table from results/*.json. Usage: python3 -I summarize.py [people]"""
import json
import pathlib
import sys

people = sys.argv[1] if len(sys.argv) > 1 else '40000'
here = pathlib.Path(__file__).parent / 'results'
for setup in ('slow-checks', 'all-open', 'three-open', 'slow-checks-nearest'):
    runs = [json.loads(p.read_text()) for p in sorted(here.glob(f'{setup}-{people}-*.json'))]
    if not runs:
        continue
    print(f'=== {setup}: {[r["people"] for r in runs]} people, crush anywhere {[r["minutesAtCrushAnywhere"] for r in runs]} min')
    for i, gate in enumerate(runs[0]['gates']):
        gs = [r['gates'][i] for r in runs]
        mins = [g['minutesAtCrush'] for g in gs]
        froms = [g['from'] for g in gs if g['from']]
        print(f'  {gate["id"]:4} {sum(m >= 1 for m in mins)}/{len(runs)} runs  {min(mins):6}-{max(mins):6} min  from {min(froms) if froms else "-"}')
    for i, road in enumerate(runs[0]['roads']):
        rs = [r['roads'][i] for r in runs]
        print(f'  {road["road"]}: blocked {[r["minutesBlocked"] for r in rs]} min, densest 10 m {[r["densestStretchPerM2"] for r in rs]} per m2')
